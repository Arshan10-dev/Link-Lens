try {
  var t = localStorage.getItem('linklens.theme');
  if (t) document.documentElement.dataset.theme = t;
  if (localStorage.getItem('linklens.motion') === 'reduce') document.documentElement.dataset.motion = 'reduce';
} catch (e) { /* storage unavailable */ }
