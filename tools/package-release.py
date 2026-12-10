"""Freeze the source and/or local runtime without machine-specific data or caches."""

import argparse
import hashlib
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def release_files(workspace):
    for path in ("package.json", "README.md", "README.zh-CN.md", "CHANGELOG.md", "CONTRIBUTING.md", "SECURITY.md",
                 "CODE_OF_CONDUCT.md", "AGENTS.md", "LICENSE", "NOTICE", "START.command", ".gitignore", ".github/workflows/ci.yml"):
        candidate = workspace / path
        if candidate.is_symlink():
            raise ValueError(f"Release file is a symlink: {path}")
        if candidate.is_file():
            yield candidate
        elif path != ".gitignore":
            raise ValueError(f"Missing release file: {path}")
    for folder in ("config", "docs", "harness", "packs", "server", "tests", "tools", "web"):
        directory = workspace / folder
        for candidate in directory.rglob("*"):
            relative = candidate.relative_to(workspace)
            if any(part.startswith(".") or part in {"__pycache__", "node_modules", "qa"} for part in relative.parts):
                continue
            if candidate.is_symlink():
                raise ValueError(f"Release file is a symlink: {relative}")
            if candidate.is_file() and candidate.suffix not in {".log", ".pyc"}:
                yield candidate


def build(workspace, output, kind="source"):
    if kind not in {"source", "runtime"}:
        raise ValueError("Expected source or runtime")
    package = json.loads((workspace / "package.json").read_text(encoding="utf-8"))
    version = package["version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+(?:-rc\.\d+)?", version):
        raise ValueError("Expected an exact release or release-candidate version")
    output.mkdir(parents=True, exist_ok=True)
    root_name = f"cf-next-harness-{version}"
    archive = output / f"{root_name}-{kind}.zip"
    staging = archive.with_suffix(".zip.tmp")
    paths = sorted(release_files(workspace))
    if kind == "runtime":
        keep = {"tools/serve.mjs", "tools/shell.mjs", "tools/export-static.mjs"}
        paths = [path for path in paths if path.relative_to(workspace).parts[0] in {"config", "docs", "server", "web"}
                 or len(path.relative_to(workspace).parts) == 1 and path.name not in {".gitignore", "AGENTS.md"}
                 or path.relative_to(workspace).as_posix() in keep]
    try:
        with ZipFile(staging, "w", compression=ZIP_DEFLATED) as source_zip:
            for file in paths:
                relative = file.relative_to(workspace).as_posix()
                entry = ZipInfo(f"{root_name}/{relative}", (1980, 1, 1, 0, 0, 0))
                entry.external_attr = (0o100755 if relative == "START.command" else 0o100644) << 16
                source_zip.writestr(entry, file.read_bytes(), compress_type=ZIP_DEFLATED)
        with ZipFile(staging) as source_zip:
            if source_zip.testzip():
                raise ValueError("Source archive failed its CRC verification")
        staging.replace(archive)
    finally:
        staging.unlink(missing_ok=True)
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    archive.with_suffix(".zip.sha256").write_text(f"{digest}  {archive.name}\n", encoding="utf-8")
    return archive, len(paths), digest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    workspace = Path(__file__).resolve().parents[1]
    parser.add_argument("--output", type=Path, default=workspace / "artifacts")
    parser.add_argument("--kind", choices=("source", "runtime", "both"), default="source")
    arguments = parser.parse_args()
    kinds = ("source", "runtime") if arguments.kind == "both" else (arguments.kind,)
    for kind in kinds:
        archive_path, count, sha256 = build(workspace, arguments.output.resolve(), kind)
        print(json.dumps({"path": str(archive_path), "files": count, "sha256": sha256}, ensure_ascii=False))
