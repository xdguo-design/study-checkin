// 注入「多背景切换」JS 到 prototype-checkin.html 的初始化区
// 锚点：注释「  // 初始化」下方的 renderTabs/renderPlans/renderHeatmap 三连，紧跟 </script>
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'prototype-checkin.html');
const src = fs.readFileSync(target, 'utf8');
let out = src;

const anchor = `  // 初始化
  renderTabs();
  renderPlans();
  renderHeatmap();
</script>`;

const inject = `  // 初始化
  renderTabs();
  renderPlans();
  renderHeatmap();

  // ============================================================
  // 多背景切换
  // 6 张备选背景：3 张纯 CSS 渐变（离线可用）+ 3 张 picsum 实景图
  // 选择写入 localStorage，刷新后保持
  // ============================================================
  var BACKGROUNDS = [
    { id: 'sky',      name: '晴空', css: 'linear-gradient(160deg, #D6E4F0 0%, #EFF5FB 55%, #FBE7C6 100%)' },
    { id: 'mint',     name: '薄荷', css: 'linear-gradient(160deg, #D8F3E6 0%, #C7EEDC 55%, #EAF7EF 100%)' },
    { id: 'peach',    name: '蜜桃', css: 'linear-gradient(160deg, #FCE4DD 0%, #FCD7C7 55%, #FFE8DC 100%)' },
    { id: 'mountain', name: '山峦', img: 'https://picsum.photos/seed/tongtu-mountain/750/1600' },
    { id: 'ocean',    name: '海洋', img: 'https://picsum.photos/seed/tongtu-ocean/750/1600' },
    { id: 'forest',   name: '森林', img: 'https://picsum.photos/seed/tongtu-forest/750/1600' }
  ];

  function currentBgId() {
    try {
      var saved = localStorage.getItem('tt_bg');
      if (saved && BACKGROUNDS.some(function (b) { return b.id === saved; })) return saved;
    } catch (e) {}
    return BACKGROUNDS[0].id;
  }

  function applyBg(bg) {
    var wrap = document.getElementById('bgWrap');
    if (!wrap) return;
    // 切换时先淡出，换底后再淡入，避免突兀
    wrap.style.opacity = '0';
    setTimeout(function () {
      wrap.style.backgroundImage = bg.img ? ('url("' + bg.img + '")') : bg.css;
      wrap.style.opacity = '.45';
    }, 180);
  }

  function renderBgSwitcher() {
    var box = document.getElementById('bgSwitcher');
    if (!box) return;
    var cur = currentBgId();
    box.innerHTML = BACKGROUNDS.map(function (b) {
      var thumb = b.img ? ('url("' + b.img.replace('750/1600', '60/60') + '")') : b.css;
      var active = b.id === cur ? ' is-active' : '';
      return '<div class="bg-dot' + active + '" data-bg="' + b.id + '" '
        + 'style="background-image:' + thumb + ';" title="' + b.name + '"></div>';
    }).join('');
    box.querySelectorAll('.bg-dot').forEach(function (dot) {
      dot.addEventListener('click', function () {
        var id = dot.dataset.bg;
        try { localStorage.setItem('tt_bg', id); } catch (e) {}
        applyBg(BACKGROUNDS.filter(function (b) { return b.id === id; })[0]);
        box.querySelectorAll('.bg-dot').forEach(function (d) { d.classList.remove('is-active'); });
        dot.classList.add('is-active');
      });
    });
  }

  // 初始化背景 + 切换器
  applyBg(BACKGROUNDS.filter(function (b) { return b.id === currentBgId(); })[0]);
  renderBgSwitcher();
</script>`;

const c = out.split(anchor).length - 1;
console.log('anchor matches:', c);
if (c !== 1) throw new Error('anchor not unique/found: ' + c);
out = out.replace(anchor, inject);

fs.writeFileSync(target, out, 'utf8');
console.log('done, new size:', out.length);
