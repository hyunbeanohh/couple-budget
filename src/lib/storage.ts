/** 브라우저 저장소 키. 서버(DB)를 붙이기 전까지 이 기기에만 저장된다. */
export const STORAGE_KEY = "ttobuga-v1";

/**
 * 첫 화면이 그려지기 전에 테마를 맞춰서 깜빡임을 막는 스크립트.
 * 서버 컴포넌트(layout)에서 <head>에 넣어야 해서 클라이언트 모듈과 분리했다.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem('${STORAGE_KEY}')||'null');var t=s&&s.prefs&&s.prefs.theme;if(!t){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){}})();`;
