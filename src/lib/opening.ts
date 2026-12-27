/**
 * 첫 로딩 화면의 저금통 자리를 처음 화면 높이로 고정한다.
 * 휴대폰은 앱이 켜지는 동안 화면 높이와 안전 영역이 바뀌어서, 그대로 따라가면 저금통이 위아래로 밀린다.
 * 화면을 돌려 너비가 바뀔 때만 다시 잰다.
 */
export const OPENING_INIT_SCRIPT = `(function(){var w=0;function f(){if(innerHeight&&innerWidth!==w){w=innerWidth;document.documentElement.style.setProperty('--opening-height',innerHeight+'px')}}f();addEventListener('resize',f)})();`;
