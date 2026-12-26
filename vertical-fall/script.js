// عناصر الأزرار
const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');
const summaryBtn = document.getElementById('summaryBtn');
const compareBtn = document.getElementById('compareBtn');
const exportBtn = document.getElementById('exportBtn');

// عناصر القوائم المنسدلة
document.getElementById('solid_select').addEventListener('change', (e) => {
  const selected = e.target.value;
  if (selected !== 'custom') {
    document.getElementById('rho_s').value = selected;
  }
});

document.getElementById('fluid_select').addEventListener('change', (e) => {
  const selected = e.target.value;
  if (selected !== 'custom') {
    document.getElementById('rho_f').value = selected;
  }
});

let chart;
let lastTimeData = [];
let lastSpeedData = [];
let lastParams = {};

// دالة المحاكاة
function simulate(params) {
  const { m, rho_s, rho_f, dragCoeff, tLimit, dragType, Fb_input } = params;
  const g = 9.81;
  const V = m / rho_s;
  const Fb = Fb_input ? Fb_input : rho_f * V * g;
  const Fg = m * g;

  const dt = Math.max(0.01, tLimit / 2000); // حدّ لعدد النقاط مهما كبر الزمن
  let t = 0;
  let v = 0;

  let timeData = [];
  let speedData = [];

  // سرعة حدية موقّعة: سالبة تعني أن الجسم يصعد (دافعة أرخميدس أكبر من الثقل)
  const vt = dragType === "linear" ? (Fg - Fb) / dragCoeff
             : Math.sign(Fg - Fb) * Math.sqrt(Math.abs(Fg - Fb) / dragCoeff);

  let t_char = 0;

  while (t <= tLimit) {
    const Fd = dragType === "linear" ? dragCoeff * v : dragCoeff * v * Math.abs(v);
    const a = (Fg - Fb - Fd) / m;

    v += a * dt;
    t += dt;

    timeData.push(t.toFixed(2));
    speedData.push(v.toFixed(4));

    if (vt !== 0 && Math.abs(v) >= 0.63 * Math.abs(vt) && t_char === 0) {
      t_char = t;
    }
  }

  const a0 = (Fg - Fb) / m;

  return { timeData, speedData, vt, a0, Fb, Fg, V, t_char };
}

function validParams(params) {
  const ok = [params.m, params.rho_s, params.rho_f, params.dragCoeff, params.tLimit].every(Number.isFinite)
    && params.m > 0 && params.rho_s > 0 && params.rho_f >= 0
    && params.dragCoeff > 0 && params.tLimit > 0 && params.Fb_input >= 0;
  if (!ok) alert('الرجاء إدخال قيم صحيحة: الكتلة والكتلة الحجمية للجسم ومعامل المقاومة والزمن أكبر من الصفر.');
  return ok;
}
function fmtTchar(t) { return t > 0 ? t.toFixed(2) + ' s' : 'لم تُبلغ خلال الزمن المختار'; }

// زر بدء المحاكاة
startBtn.onclick = () => {
  const params = getParams();
  if (!validParams(params)) return;
  const result = simulate(params);

  lastTimeData = result.timeData;
  lastSpeedData = result.speedData;
  lastParams = result;

  drawChart([{
    label: 'السرعة (m/s)',
    data: result.speedData,
    borderColor: '#28a745'
  }], result.timeData);

  clearInfo();
};

// زر إعادة الضبط
resetBtn.onclick = () => {
  document.getElementById('fluid_select').value = '1000';
  document.getElementById('rho_f').value = '1000';
  document.getElementById('solid_select').value = '7800';
  document.getElementById('rho_s').value = '7800';
  document.getElementById('mass').value = '1';
  document.getElementById('fb_input').value = '';
  document.getElementById('drag_coeff').value = '0.5';
  document.getElementById('time_limit').value = '10';
  document.getElementById('drag_type').value = 'linear';
  lastTimeData = []; lastSpeedData = []; lastParams = {};
  if (chart) { chart.destroy(); chart = null; }
  clearInfo();
};

// زر ملخص المعلومات
summaryBtn.onclick = () => {
  if (lastParams.vt === undefined) { alert('ابدأ المحاكاة أولاً.'); return; }
  document.getElementById('summaryInfo').innerHTML = `
    <h3>📄 ملخص المعلومات</h3>
    <p>🔹 السرعة الحدية: ${lastParams.vt.toFixed(4)} m/s${lastParams.vt < 0 ? ' (الجسم يصعد لأن دافعة أرخميدس أكبر من الثقل)' : ''}</p>
    <p>🔹 التسارع الابتدائي: ${lastParams.a0.toFixed(4)} m/s²</p>
    <p>🔹 الزمن المميز للسقوط (63% من السرعة الحدية): ${fmtTchar(lastParams.t_char)}</p>
    <p>🔹 قوة الثقل: ${lastParams.Fg.toFixed(2)} N</p>
    <p>🔹 دافعة أرخميدس: ${lastParams.Fb.toFixed(2)} N</p>
    <p>🔹 الحجم المزاح: ${lastParams.V.toFixed(6)} m³</p>
    <p>🔹 المعادلات المستعملة:</p>
    <ul>
      <li>F<sub>g</sub> = m × g</li>
      <li>F<sub>b</sub> = ρ<sub>f</sub> × V × g (أو حسب إدخال المستخدم)</li>
      <li>F<sub>d</sub> = kv أو kv²</li>
      <li>V<sub>t</sub> = (Fg - Fb)/k (خطية) أو √[(Fg - Fb)/k] (تربيعية)</li>
    </ul>
  `;
};

// زر المقارنة
compareBtn.onclick = () => {
  const params1 = getParams();
  if (!validParams(params1)) return;
  const params2 = { ...params1, m: params1.m * 1.5, Fb_input: params1.Fb_input * 1.5 };

  const result1 = simulate(params1);
  const result2 = simulate(params2);

  const maxLength = Math.max(result1.timeData.length, result2.timeData.length);
  const commonTime = result1.timeData.slice(0, maxLength);

  drawChart([
    {
      label: 'التجربة الأصلية',
      data: result1.speedData,
      borderColor: '#28a745'
    },
    {
      label: 'كتلة أكبر',
      data: result2.speedData,
      borderColor: '#dc3545'
    }
  ], commonTime);

  document.getElementById('comparisonTable').innerHTML = `
    <h3>📊 مقارنة البيانات</h3>
    <table>
      <tr>
        <th>الخاصية</th>
        <th>التجربة الأصلية</th>
        <th>كتلة أكبر</th>
      </tr>
      <tr>
        <td>الكتلة (kg)</td>
        <td>${params1.m}</td>
        <td>${params2.m}</td>
      </tr>
      <tr>
        <td>السرعة الحدية (m/s)</td>
        <td>${result1.vt.toFixed(4)}</td>
        <td>${result2.vt.toFixed(4)}</td>
      </tr>
      <tr>
        <td>التسارع الابتدائي (m/s²)</td>
        <td>${result1.a0.toFixed(4)}</td>
        <td>${result2.a0.toFixed(4)}</td>
      </tr>
      <tr>
        <td>الزمن المميز للسقوط (63% من السرعة الحدية)</td>
        <td>${fmtTchar(result1.t_char)}</td>
        <td>${fmtTchar(result2.t_char)}</td>
      </tr>
      <tr>
        <td>دافعة أرخميدس (N)</td>
        <td>${result1.Fb.toFixed(2)}</td>
        <td>${result2.Fb.toFixed(2)}</td>
      </tr>
    </table>
  `;
};

// زر التصدير
exportBtn.onclick = () => {
  if (!lastTimeData.length) { alert('ابدأ المحاكاة أولاً.'); return; }
  let csv = 'الزمن (s), السرعة (m/s)\n';
  lastTimeData.forEach((t, i) => {
    csv += `${t}, ${lastSpeedData[i]}\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'simulation_data.csv';
  a.click();
  URL.revokeObjectURL(url);
};


// جمع المدخلات
function getParams() {
  return {
    m: parseFloat(document.getElementById('mass').value),
    rho_s: parseFloat(document.getElementById('rho_s').value),
    rho_f: parseFloat(document.getElementById('rho_f').value),
    dragCoeff: parseFloat(document.getElementById('drag_coeff').value),
    tLimit: parseFloat(document.getElementById('time_limit').value),
    dragType: document.getElementById('drag_type').value,
    Fb_input: parseFloat(document.getElementById('fb_input').value) || 0
  };
}

// رسم المنحنى
function drawChart(datasets, labels) {
  if (typeof Chart === 'undefined') { alert('تعذّر تحميل مكتبة الرسم البياني (Chart.js). تحقق من الاتصال بالإنترنت ثم أعد تحميل الصفحة.'); return; }
  if (chart) chart.destroy();
  chart = new Chart(document.getElementById('chart'), {
    type: 'line',
    data: {
      labels: labels,
      datasets: datasets
    },
    options: {
      responsive: true,
      scales: {
        x: { title: { display: true, text: 'الزمن (s)' } },
        y: { title: { display: true, text: 'السرعة (m/s)' } }
      }
    }
  });
}

// مسح معلومات النوافذ
function clearInfo() {
  document.getElementById('comparisonTable').innerHTML = "";
  document.getElementById('summaryInfo').innerHTML = "";
}