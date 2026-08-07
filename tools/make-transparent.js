// 把 bg-young.jpg 的蓝色渐变背景去底，输出 bg-young.png
// 方法：从图像 4 个角做区域生长 flood-fill，相邻像素颜色差 < tol 视为同一背景。
//   - 背景自身渐变：相邻像素差 < 6（诊断实测），所以 tol=30 很安全；
//   - 前景主体边缘：与背景差 > 100，会在边缘卡住，不会渗进主体。
// 仅去掉与边角连通的背景；主体内部即使有蓝色，只要被一圈非相似边缘包围就不会被影响。
const fs = require('fs');
const path = require('path');
const Jimp = require('jimp');

const IN = path.join(__dirname, '..', 'bg-young.jpg');
const OUT = path.join(__dirname, '..', 'bg-young.png');
const TOL = 30; // 局部相邻颜色容差（欧氏距离）

(async () => {
  const img = await Jimp.read(IN);
  const W = img.bitmap.width;
  const H = img.bitmap.height;
  const data = img.bitmap.data; // RGBA
  const at = (x, y) => {
    const i = (y * W + x) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };

  const bg = new Uint8Array(W * H);     // 1 = 判定为背景
  const checked = new Uint8Array(W * H); // 1 = 已处理
  const q = new Uint32Array(W * H);      // 队列，存像素索引
  let qh = 0;
  let qt = 0;

  // 4 个角作为种子
  const seeds = [
    [0, 0],
    [W - 1, 0],
    [0, H - 1],
    [W - 1, H - 1],
  ];
  for (const [x, y] of seeds) {
    const idx = y * W + x;
    if (!checked[idx]) {
      checked[idx] = 1;
      bg[idx] = 1;
      q[qt++] = idx;
    }
  }

  const tol2 = TOL * TOL;
  let count = seeds.length;
  while (qh < qt) {
    const idx = q[qh++];
    const x = idx % W;
    const y = (idx / W) | 0;
    const i = idx * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    // 4 邻域
    const neigh = [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ];
    for (const [nx, ny] of neigh) {
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const nidx = ny * W + nx;
      if (checked[nidx]) continue;
      checked[nidx] = 1;
      const ni = nidx * 4;
      const dr = data[ni] - r;
      const dg = data[ni + 1] - g;
      const db = data[ni + 2] - b;
      if (dr * dr + dg * dg + db * db <= tol2) {
        bg[nidx] = 1;
        q[qt++] = nidx;
        count++;
      }
    }
  }

  // 写 alpha：背景置 0，其余保留 255
  let bgPixels = 0;
  for (let p = 0; p < W * H; p++) {
    if (bg[p]) {
      data[p * 4 + 3] = 0;
      bgPixels++;
    }
  }

  await img.writeAsync(OUT);
  const total = W * H;
  console.log(`image: ${W}x${H} = ${total}px`);
  console.log(`background removed: ${bgPixels}px (${(bgPixels / total * 100).toFixed(1)}%)`);
  console.log(`foreground kept: ${total - bgPixels}px (${((total - bgPixels) / total * 100).toFixed(1)}%)`);
  console.log(`output: ${OUT} (${fs.statSync(OUT).size} bytes)`);
})();
