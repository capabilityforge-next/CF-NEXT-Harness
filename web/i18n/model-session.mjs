// en, es, zh-Hans, zh-Hant, ja, ko
const copy = {
  open: ['Model setup', 'Configurar modelo', '模型设置', '模型設定', 'モデル設定', '모델 설정'],
  local: ['Local lessons are ready', 'Las lecciones locales están listas', '本地课程已就绪', '本機課程已就緒', '端末内のレッスンを利用できます', '기기 내 학습을 시작할 수 있어요'],
  title: ['Set up a study model', 'Configura un modelo de estudio', '设置学习模型', '設定學習模型', '学習モデルを設定', '학습 모델 설정'],
  close: ['Close model setup', 'Cerrar la configuración del modelo', '关闭模型设置', '關閉模型設定', 'モデル設定を閉じる', '모델 설정 닫기'],
  simulation: ["Local simulation. Test keys only.", "Simulación local. Solo claves de prueba.", "本机模拟。请只用测试密钥。", "本機模擬。請只用測試金鑰。", "端末内の接続テストです。テストキー専用。", "기기 내 모의 테스트예요. 테스트 키만 사용하세요."],
  manual: ["Enter a test key", "Introducir una clave de prueba", "输入测试密钥", "輸入測試金鑰", "テストキーを入力", "테스트 키 입력"],
  provider: ['Provider', 'Proveedor', '提供方', '供應商', '提供元', '제공사'],
  pinned: ['Preset: {model} · text only', 'Modelo de prueba: {model} · solo texto', '预设 {model} · 仅文本', '預設 {model} · 僅文字', 'プリセットは {model} · テキスト専用', '기본 모델 {model} · 텍스트 전용'],
  preferred: ['{provider} · first choice', '{provider} · primera opción', '{provider} · 首选', '{provider} · 首選', '{provider} · 第一候補', '{provider} · 우선 선택'],
  key: ['Test key', 'Clave de prueba', '测试密钥', '測試金鑰', 'テストキー', '테스트 키'],
  sample: ["Test the preset", "Probar la configuración", "测试预设", "測試預設", "プリセットを試す", "기본 설정 시험하기"],
  check: ['Test connection', 'Probar conexión', '测试连接', '測試連線', '接続をテスト', '연결 테스트'],
  continue: ['Continue studying', 'Seguir estudiando', '继续学习', '繼續學習', '学習を続ける', '학습 계속하기'],
  disconnect: ['Disconnect', 'Desconectar', '断开连接', '中斷連線', '接続を解除', '연결 끊기'],
  advanced: ['Advanced model settings', 'Ajustes avanzados del modelo', '进阶模型设置', '進階模型設定', 'モデルの詳細設定', '고급 모델 설정'],
  current: ['Model for lesson focus', 'Modelo para elegir el enfoque', '挑选讲解重点的模型', '挑選講解重點的模型', '解説の重点を選ぶモデル', '설명에서 핵심을 고를 모델'],
  recommended: ['{model} · recommended', '{model} · recomendado', '{model} · 推荐', '{model} · 推薦', '{model} · おすすめ', '{model} · 추천'],
  restore: ['Restore recommended model', 'Restaurar el modelo recomendado', '恢复推荐模型', '還原推薦模型', 'おすすめのモデルに戻す', '추천 모델로 되돌리기'],
  role: ["Simulation highlights a checked step. Photos and questions stay here.", "La simulación destaca un paso revisado. Las fotos y preguntas quedan aquí.", "模拟选择已核对的步骤。题文和照片留在本机。", "模擬選擇已核對的步驟。題文和照片留在本機。", "確認済みの手順を試しに強調します。問題と写真は端末内に残ります。", "검토된 단계를 강조하는 모의 테스트예요. 문제와 사진은 기기에 남아요."],
  checking: ["Checking test connection…", "Probando la conexión…", "正在测试连接…", "正在測試連線…", "接続をテスト中…", "연결 확인 중…"],
  ready: ['Simulation ready · {provider} · {model}', 'Simulación lista · {provider} · {model}', '模拟就绪 · {provider} · {model}', '模擬已就緒 · {provider} · {model}', '接続テスト完了 · {provider} · {model}', '모의 연결 준비 완료 · {provider} · {model}'],
  restored: ['Recommended model restored: {model}.', 'Modelo recomendado restaurado: {model}.', '已恢复推荐模型 {model}。', '已還原推薦模型 {model}。', 'おすすめのモデル {model} に戻しました。', '추천 모델 {model}(으)로 되돌렸습니다.'],
  closed: ["Test connection ended.", "Conexión de prueba cerrada.", "测试连接已结束。", "測試連線已結束。", "テスト接続を終了しました。", "테스트 연결이 종료됐어요."],
  invalid: ["Use the example key or continue studying.", "Usa la clave de ejemplo o sigue estudiando.", "可用示例密钥或直接继续学习。", "可用範例金鑰或直接繼續學習。", "サンプルキーを使うか、学習を続けてください。", "예시 키를 쓰거나 학습을 계속하세요."],
  rejected: ["Test key rejected. Try the preset.", "Clave de prueba rechazada. Prueba la configuración.", "测试密钥未通过。可测试预设。", "測試金鑰未通過。可測試預設。", "テストキーが拒否されました。プリセットを試してください。", "테스트 키가 거부됐어요. 기본 설정을 시험해 보세요."],
  empty: ['No supported study model appears in this test catalog. Try the example key or use local lessons.', 'En este catálogo de prueba no hay modelos de estudio compatibles. Prueba la clave de ejemplo o sigue con las lecciones locales.', '这个测试目录没有受支持的学习模型。可换示例密钥，或继续本地课程。', '這個測試目錄沒有支援的學習模型。可換用範例金鑰，或繼續本機課程。', 'このテストカタログに対応モデルがありません。サンプルキーを試すか、端末内のレッスンを利用してください。', '이 테스트 목록에 지원되는 학습 모델이 없습니다. 예시 키를 사용하거나 기기에서 학습하세요.'],
  busy: ["Test service busy. Try again or study locally.", "Servicio ocupado. Reintenta o estudia en el dispositivo.", "测试服务繁忙。可重试或本地学习。", "測試服務忙碌。可重試或在本機學習。", "混み合っています。再試行するか、端末内で学習してください。", "테스트 서비스가 바빠요. 다시 시도하거나 기기에서 공부하세요."],
  timeout: ["Test timed out. Your lesson is saved.", "La prueba agotó el tiempo. Tu lección está guardada.", "测试超时，当前课程仍在。", "測試逾時，目前課程仍在。", "テストがタイムアウトしました。学習内容は残っています。", "시간이 초과됐어요. 학습 내용은 그대로예요."],
  unavailable: ["Test connection unavailable. Keep studying locally.", "Prueba no disponible. Sigue estudiando en el dispositivo.", "测试连接暂不可用。可继续本地学习。", "測試連線暫不可用。可繼續在本機學習。", "接続をテストできません。端末内で学習を続けられます。", "테스트 연결이 안 돼요. 기기에서 계속 공부할 수 있어요."],
  offline: ["Offline. Keep studying locally.", "Sin conexión. Sigue estudiando en el dispositivo.", "离线，可继续本地学习。", "離線，可繼續在本機學習。", "オフラインです。端末内で学習を続けられます。", "오프라인이에요. 기기에서 학습을 계속할 수 있어요."],
  focus: ['Choose a study focus', 'Elegir en qué centrarte', '选一个讲解重点', '選一個講解重點', '解説の重点を選ぶ', '설명에서 집중할 부분 고르기'],
  useFocus: ['Highlight this focus', 'Destacar este enfoque', '突出这个重点', '凸顯這個重點', 'この重点を強調', '이 부분 강조하기'],
};

export function modelCopy(key, locale, values = {}) {
  const index = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'].indexOf(locale);
  return (copy[key]?.[Math.max(0, index)] ?? '').replace(/\{([a-zA-Z]+)\}/gu, (_, name) => values[name] ?? '');
}
