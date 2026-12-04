import rebuild_v2, io, pandas as pd
svc = rebuild_v2.get_drive_service()
files = rebuild_v2.list_drive_folder(svc, rebuild_v2.INPUT_FOLDER_ID)
nov_files = {k: v for k, v in files.items() if 'Nov 2 - 8' in k}
print(f'Found {len(nov_files)} files for Nov 2 - 8. Downloading and counting...')
q1_c, q1_sess = 0, set()
q3_c, q3_sess = 0, set()
for name, fid in sorted(nov_files.items()):
    buf = rebuild_v2.download_stream(svc, fid)
    df = pd.read_csv(buf, low_memory=False)
    rows = len(df)
    col = 'Visitor ID' if 'Visitor ID' in df.columns else 'courier_id'
    sessions = set(df[col].dropna().astype(str))
    if 'Q1g' in name or 'Q1.' in name or 'Q1 ' in name:
        q1_c += rows
        q1_sess.update(sessions)
    elif 'Q3' in name:
        q3_c += rows
        q3_sess.update(sessions)
    print(f'  {name} -> {rows:>4} rows')
print('-' * 45)
print(f'Total Nov 2 - 8 Q1 rows:            {q1_c}')
print('Total Nov 2 - 8 Q1 unique sessions: {qqual_q_sess: len(q1_sess)}')
print(f'Total Nov 2 - 8 Q3 rows (feedback): {q3_c}')
print(f'Total Nov 2 - 8 Q3 unique sessions: {len(q3_sess)}')
