import re

s = open('rebuild_v2.py', encoding='utf-8').read().replace('\r\n', '\n')

new_loader = '''def load_gold_courier_ids(service):
    \"\"\"Loads Gold courier IDs indexed by YYYY-MM month from local CSV/ZIP files.\"\"\"
    import zipfile, re
    gold_by_month = {}
    local_patterns = ['**/*Gold*.csv', '**/*gold*.csv', '**/*Gold*.zip', '**/*gold*.zip']
    local_files = []
    for p in local_patterns:
        local_files.extend(glob.glob(p, recursive=True))
    def _add_gdf(gdf, fname):
        col = next((c for c in gdf.columns if 'courier' in c.lower()), None)
        if not col:
            return
        m_file = re.search(r'(20\\d{2}-\\d{2})', fname)
        fallback_m = m_file.group(1) if m_file else 'default'
        mcol = next((c for c in gdf.columns if c.lower() == 'month'), None)
        if mcol:
            for mval, grp in gdf.groupby(mcol):
                mkey = str(mval).strip()[:7]
                gold_by_month.setdefault(mkey, set()).update(grp[col].dropna().astype(str).str.strip().unique())
        else:
            gold_by_month.setdefault(fallback_m, set()).update(gdf[col].dropna().astype(str).str.strip().unique())
    for lf in set(local_files):
        try:
            if lf.endswith('.zip'):
                with zipfile.ZipFile(lf) as zf:
                    for member in zf.namelist():
                        if member.endswith('.csv'):
                            with zf.open(member) as zf_file:
                                _add_gdf(pd.read_csv(zf_file, low_memory=False), lf + '::' + member)
            else:
                _add_gdf(pd.read_csv(lf, low_memory=False), lf)
        except Exception as e:
            print(f"  Warning reading gold file {lf}: {e}")
    for mk in sorted(gold_by_month.keys()):
        print(f"  Loaded {len(gold_by_month[mk]):,} Gold Courier IDs for {mk}.")
    return gold_by_month'''

helper_code = '''    if isinstance(gold_ids, dict):
        _sorted_gold_months = sorted([k for k in gold_ids.keys() if k != 'default'])
        def _is_gold_at(cid, d_str):
            mk = str(d_str)[:7]
            if mk in gold_ids:
                return cid in gold_ids[mk]
            prior = [k for k in _sorted_gold_months if k <= mk]
            if prior:
                return cid in gold_ids[prior[-1]]
            if _sorted_gold_months:
                return cid in gold_ids[_sorted_gold_months[0]]
            return cid in gold_ids.get('default', set())
    else:
        def _is_gold_at(cid, d_str):
            return cid in gold_ids
    transcripts_gold = [t for t in transcripts_all if _is_gold_at(t["c"], t["d"])]''

assert 'def load_gold_courier_ids(service):' in s
assert '    transcripts_gold = [t for t in transcripts_all if t["c"] in gold_ids]' in s
s = re.sub(r'def load_gold_courier_ids\(service\):.*return gold_ids', new_loader, s, count=1, flags=re.DOTALL)
s = s.replace('    transcripts_gold = [t for t in transcripts_all if t["c"] in gold_ids]', helper_code, 1)
s = s.replace('q1_only_gold = [q for q in q1_only_all if q["c"] in gold_ids]', 'q1_only_gold = [q for q in q1_only_all if _is_gold_at(q["c"], q["d"])]', 1)
open('rebuild_v2.py', 'w', encoding='utf-8', newline='\n').write(s)
print('SUCCESS: rebuild_v2.py updated!)
