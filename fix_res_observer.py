h = open("index.html", encoding="utf-8").read().replace("\r\n", "\n")

start_marker = "// --- Resolution Rate KPI Card: Q3 Only vs All Respondents (Q1) ---"
end_marker = "</script>"
assert start_marker in h, "Resolution block not found"

s_idx = h.index(start_marker)
e_idx = h.rindex(end_marker)

safe_res_script = """// --- Resolution Rate KPI Card: Q3 Only vs All Respondents (Q1) ---
(function initResolutionQ3VsAllQ1() {
  let isRendering = false;

  const renderResCard = () => {
    if (isRendering) return;
    const resValEl = document.getElementById('resVal');
    const resSubEl = document.getElementById('resSub');
    const resCard = (resSubEl || resValEl)?.closest('.kpi-card');
    if (!resCard || !resSubEl) return;

    isRendering = true;
    try {
      // 1. Hide 'Q3 ONLY' pill badge so the heading is just 'RESOLUTION RATE'
      resCard.querySelectorAll('span, div').forEach(el => {
        if (el.children.length === 0 && el.textContent.trim().toUpperCase() === 'Q3 ONLY') {
          el.style.display = 'none';
        }
      });

      // Remove any extra stacked line from earlier patches
      const extra = resCard.querySelector('.res-q1q3-line');
      if (extra) extra.remove();

      // 2. Capture native comparison text (vs. all-time / vs. prev period / No prior period)
      if (!resSubEl.innerHTML.includes('All Respondents (Q1):')) {
        resSubEl.dataset.baseSub = resSubEl.innerHTML;
      }
      const baseComparison = (resSubEl.dataset.baseSub || '').trim();

      // 3. Compute Q3-only rate and All-Respondents (Q1) rate dynamically from the active KPI values
      const q3RateStr = (resValEl?.textContent || '0.0%').trim();
      const q3RateNum = parseFloat(q3RateStr) || 0;
      const q3Tot = parseInt((document.getElementById('countVal')?.textContent || '0').replace(/,/g, ''), 10);
      const q1Tot = parseInt((document.getElementById('q1CountVal')?.textContent || '0').replace(/,/g, ''), 10);

      const tArr = (typeof latestDisplayedTranscripts !== 'undefined' && Array.isArray(latestDisplayedTranscripts)) ? latestDisplayedTranscripts : [];
      const q3Yes = tArr.length > 0 ? tArr.filter(t => t.q2 === 'Yes').length : Math.round((q3RateNum / 100) * q3Tot);
      const allQ1RateStr = (q1Tot > 0 ? (q3Yes / q1Tot) * 100 : 0).toFixed(1) + '%';

      resSubEl.innerHTML =
        'Q3 only: <strong>' + q3RateStr + '</strong> • All Respondents (Q1): <strong>' + allQ1RateStr + '</strong>' +
        (baseComparison ? '<div style="margin-top:2px">' + baseComparison + '</div>' : '');
    } finally {
      setTimeout(() => { isRendering = false; }, 0);
    }
  };

  const attach = () => {
    renderResCard();
    const obs = new MutationObserver(() => {
      if (isRendering) return;
      const resSubEl = document.getElementById('resSub');
      if (resSubEl && !resSubEl.innerHTML.includes('All Respondents (Q1):')) {
        resSubEl.dataset.baseSub = resSubEl.innerHTML;
      }
      renderResCard();
    });
    ['resVal', 'resSub', 'countVal', 'q1CountVal'].forEach(id => {
      const el = document.getElementById(id);
      if (el) obs.observe(el, { childList: true, characterData: true, subtree: true });
    });
  };

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attach);
  } else {
    attach();
  }
})();
"""

h = h[:s_idx] + safe_res_script + h[e_idx:]

s = h[h.index("<script>"):h.rindex("</script>")]
assert s.count("{") == s.count("}"), "Unbalanced braces"
assert s.count("(") == s.count(")"), "Unbalanced parens"

open("index.html", "w", encoding="utf-8").write(h)
print("SUCCESS: Fixed MutationObserver guard and verified script balance!")