import test from "node:test";
import assert from "node:assert/strict";
import { areaChartSvg, barChartSvg } from "../js/chart.js";

const opt = { width: 300, height: 100 };

test("area chart data kosong menghasilkan svg tanpa NaN", () => {
  const s = areaChartSvg([], opt);
  assert.match(s, /^<svg/);
  assert.equal(/NaN|undefined|Infinity/.test(s), false);
});

test("area chart nilai nol semua tidak membagi nol", () => {
  assert.equal(/NaN|Infinity/.test(areaChartSvg([0, 0, 0], opt)), false);
});

test("area chart satu titik tidak NaN", () => {
  assert.equal(/NaN|Infinity/.test(areaChartSvg([5], opt)), false);
});

test("area chart berisi path untuk data biasa", () => {
  const s = areaChartSvg([1, 5, 2], opt);
  assert.match(s, /<svg/);
  assert.match(s, /<path/);
});

test("area chart menerima nilai negatif tanpa NaN", () => {
  const s = areaChartSvg([-5, 5, -2], opt);
  assert.equal(/NaN|Infinity/.test(s), false);
  assert.match(s, /<path/);
});

test("bar chart nilai nol semua tidak NaN", () => {
  assert.equal(/NaN|Infinity/.test(barChartSvg([0, 0], opt)), false);
});

test("bar chart membuat satu batang per nilai", () => {
  const s = barChartSvg([1, 2, 3], opt);
  assert.equal((s.match(/<rect/g) || []).length, 3);
});

test("bar chart nilai negatif memakai kelas neg", () => {
  assert.match(barChartSvg([3, -2], opt), /class="neg"/);
});

test("label batang di-escape di dalam title", () => {
  const s = barChartSvg([1], { ...opt, labels: ['<b>"x"</b>'] });
  assert.equal(s.includes("<b>"), false);
  assert.match(s, /&lt;b&gt;/);
});

test("svg memakai viewBox supaya ikut lebar layar", () => {
  assert.match(areaChartSvg([1, 2], opt), /viewBox="0 0 300 100"/);
});
