h = open("index.html", encoding="utf-8").read()

old_block = """        // 6. Q1 Respondents
        const curQ1N = parseInt(String(document.getElementById('q1CountVal')?.textContent || '').replace(/,/g, ''), 10);
        _fmtCount('q1CountSub', curQ1N, _q1Tot);
      }
    }
  } catch (e) { console.error('prevPeriodToggle:', e); }"""

new_block = """        // 6. Q1 Respondents
        const curQ1N = parseInt(String(document.getElementById('q1CountVal')?.textContent || '').replace(/,/g, ''), 10);
        _fmtCount('q1CountSub', curQ1N, _q1Tot);
      } else {
        // Earliest period or Yearly (2026 only): clearly indicate no prior period exists
        ['negQ1Sub', 'posQ1Sub', 'resSub', 'countSub', 'q1CountSub'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.innerHTML = '<span style="color:var(--muted,#64748b)">No prior period available</span>';
        });
        const csatEl = document.getElementById('avgCsatSub');
        if (csatEl) {
          const origHtml = csatEl.dataset.allTimeHtml || csatEl.innerHTML;
          const cutIdx = origHtml.indexOf('all-time');
          const baseTxt = cutIdx > 0 ? origHtml.slice(0, cutIdx - 1).trim() : origHtml.trim();
          csatEl.innerHTML = baseTxt + ' <span style="color:var(--muted,#64748b)">(no prior period)</span>';
        }
      }
    }
  } catch (e) { console.error('prevPeriodToggle:', e); }"""

assert old_block in h, "Target block not found in index.html"
h = h.replace(old_block, new_block, 1)

s = h[h.index("<script>"):h.rindex("</script>")]
assert s.count("{") == s.count("}"), "Unbalanced braces"
assert s.count("(") == s.count(")"), "Unbalanced parens"

open("index.html", "w", encoding="utf-8").write(h)
print("SUCCESS: Added explicit no-prior-period handling across all 6 KPI cards!")