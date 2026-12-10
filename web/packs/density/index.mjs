// 由 `tutor register` 生成,请改 packs/ 下的源文件。
import lesson from './lesson.mjs';
import copy from './i18n.mjs';
export default {
  api: 1, id: "density", skillId: "physics",
  version: "0.1.0", starter: "一个物体的质量是 54 g,体积是 20 cm³,求它的密度。",
  references: [{"title":"NIST SP 811 (2008), §8.6.7. doi:10.6028/NIST.SP.811e2008","version":"2008 版;网页标注 Updated August 18, 2025;读取日期 2026-12-08"},{"title":"NIST SP 811 (2008), §6.1.6. doi:10.6028/NIST.SP.811e2008","version":"2008 版;网页标注 Updated December 8, 2025;读取日期 2026-12-08"},{"title":"NIST SP 811 (2008), §5.1.1 Table 6. doi:10.6028/NIST.SP.811e2008","version":"2008 版;网页标注 Updated December 8, 2025;读取日期 2026-12-08"}],
  title: copy.title, description: copy.description,
  detect: lesson.detect, derive: lesson.derive, practice: lesson.practice,
};
