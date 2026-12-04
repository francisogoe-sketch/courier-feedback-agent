# Courier CSAT Dashboard — L1 & L2 Taxonomy and Keyword Mapping

**Prepared for:** Julia Corvino  
**Total Classified Q3 Transcripts Indexed:** 24,598  

---

## 1. L1 & L2 Pillar Hierarchy (Live Production Mapping)

Every Q3 transcript is mapped to one **L1 Pillar** (5 core operational domains) and a granular **L2 Sub-Pillar**. Below is the exact hierarchy currently active in `data.json` along with transcript volumes:

| L1 Pillar | L2 Sub-Pillar | Transcript Count (All) | Share of Total |
| :--- | :--- | ---: | ---: |
| **Unclassified** | Unclassified | 24,598 | 100.0% |

---

## 2. Classification & Keyword Mapping Rules

The following classification dictionaries and mapping rules were extracted directly from the repository's data-pipeline scripts:

### Source: `build_master_data.py`
```python
col_map = {}
    for c in df.columns:
        cl = c.lower()
        if "courier" in cl:
            col_map[c] = "courier_id"
        elif "visitor" in cl:
            col_map[c] = "Visitor ID"
        elif cl == "date":
            col_map[c] = "response_datetime"
        elif cl == "response":
            col_map[c] = "response_original"

    df = df.rename(columns=col_map)

    # Validate essential columns
    for req in ["courier_id", "Visitor ID", "response_datetime", "response_original"]:
        if req not in df.columns:
            print(f"Skipping {fname}: Missing column '{req}'")
            return None

    df["region"] = region
    df["platform"] = platform
    df["question"] = question
    df["source_file"] = fname
    df["response_english"] = df["response_original"]
    df["response_datetime"] = pd.to_datetime(df["response_datetime"])

    return df
```

### Source: `build_master_data.py`
```python
week_map = {w: i + 1 for i, w in enumerate(unique_weeks)}
    full_df["week_number"] = full_df["week_start"].map(week_map)

    # Sort dataset chronologically
    full_df = full_df.sort_values(["response_datetime", "region", "platform"]).reset_index(drop=True)

    # 6. Safety check: Total records must never drop below historical unique base
    if len(full_df) < initial_base_rows:
        raise ValueError(
            f"SAFETY ABORT: Resulting dataset ({len(full_df):,} rows) has fewer records "
            f"than base ({initial_base_rows:,} rows)! Update halted."
        )

    rows_added = len(full_df) - initial_base_rows
    print(f"Merge & Deduplication complete: {rows_added:,} new rows added.")
    print(f"Total dataset size: {len(full_df):,} rows across {len(unique_weeks)} weeks.")

    # 7. Save updated base Parquet (Primary source of truth)
    os.makedirs(os.path.dirname(BASE_PARQUET), exist_ok=True)
    full_df.to_parquet(BASE_PARQUET, index=False)
    print(f"Successfully saved updated base dataset to: {BASE_PARQUET}")

    # 8. Generate and save summary CSV
    summary_df = generate_weekly_summary(full_df)
    os.makedirs(os.path.dirname(OUTPUT_SUMMARY_CSV), exist_ok=True)
    summary_df.to_csv(OUTPUT_SUMMARY_CSV, index=False)
    print(f"Successfully saved summary metrics to: {OUTPUT_SUMMARY_CSV}")

    # 9. Sync backwards-compatible CSV export
    full_df.to_csv(OUTPUT_MASTER_CSV, index=False)
    print(f"Synced master export: {OUTPUT_MASTER_CSV}")
```

### Source: `feedback_agent.py`
```python
PILLAR_DISPLAY = {
    "Pillar 1":"Support Quality",
    "Pillar 2":"App / Tech Issues",
    "Pillar 3":"Partner & External Delays",
    "Pillar 4":"Compensation",
    "Pillar 5":"General / Minimal / Positive",
}
PILLAR_ORDER=["Pillar 1","Pillar 2","Pillar 3","Pillar 4","Pillar 5"]
```

### Source: `feedback_agent.py`
```python
def classify_text(self,text):
        if pd.isna(text) or not str(text).strip() or len(str(text).split())<2:
            return {"theme":"General / Minimal Feedback","pillar":"Pillar 5",
                    "pillar_name":PILLAR_DISPLAY["Pillar 5"],"routing":"Triage","cadence":"Ongoing"}
        lower=str(text).lower()
        for theme,data in THEMES.items():
            for kw in data["keywords"]:
                if kw.lower() in lower:
                    return {"theme":theme,"pillar":data["pillar"],
                            "pillar_name":PILLAR_DISPLAY[data["pillar"]],
                            "routing":data["routing"],"cadence":data["cadence"]}
        return {"theme":"General / Minimal Feedback","pillar":"Pillar 5",
                "pillar_name":PILLAR_DISPLAY["Pillar 5"],"routing":"Triage","cadence":"Ongoing"}

    def classify_dataframe(self,df):
        log.info("  Classifying Q3 text...")
        res=df["q3_text"].apply(self.classify_text).apply(pd.Series)
        df=pd.concat([df,res],axis=1)

        # Q1 CSAT sentiment
        if "q1_rating" in df.columns:
            log.info("  Computing Q1 CSAT sentiment...")
            rs=df["q1_rating"].astype(str).str.strip()
            df["csat_valid"]   =rs.isin(VALID_RATINGS).astype(int)
            df["csat_positive"]=rs.isin(POS_RATINGS).astype(int)
            df["csat_negative"]=rs.isin(NEG_RATINGS).astype(int)
            df["csat_sentiment"]=rs.apply(lambda x:"positive" if x in POS_RATINGS
                                          else("negative" if x in NEG_RATINGS else "no_response"))
        else:
            df["csat_valid"]=0; df["csat_positive"]=0
            df["csat_negative"]=0; df["csat_sentiment"]="no_response"
            log.warning("  Q1 rating not found")

        # Q2 resolution
        if "q2_resolution" in df.columns:
            df["resolved"]=df["q2_resolution"].astype(str).str.lower().str.strip()\
                .isin(["yes","y","1","true","resolved","כן","נפתר"]).astype(int)
        else:
            df["resolved"]=pd.NA

        df["in_X"]=(df["pillar"]!="Pillar 5").astype(int)

        if "submitted_at" in df.columns:
            df["Date"]=pd.to_datetime(df["submitted_at"],errors="coerce")
        elif "Date" in df.columns:
            df["Date"]=pd.to_datetime(df["Date"],errors="coerce")
        else: df["Date"]=pd.NaT

        df["week_start"]=df["Date"].dt.to_period("W").apply(
            lambda p:p.start_time.strftime("%Y-%m-%d") if hasattr(p,"start_time") else "")
        df["month"]=df["Date"].dt.strftime("%Y-%m")
        df["quarter"]=df["Date"].dt.to_period("Q").astype(str)

        v=df["csat_valid"].sum(); pos=df["csat_positive"].sum(); neg=df["csat_negative"].sum()
        log.info(f"  Q1 valid:{v:,}  positive:{pos:,}  negative:{neg:,}")
        log.info(f"  Q3 actionable: {(df['pillar']!='Pillar 5').sum():,}")
        return df
```

### Source: `rebuild_dashboard.py`
```python
PILLAR_NAME_FIX = {
    "Pillar 1": "Support Quality",
    "Pillar 2": "App / Tech Issues",
    "Pillar 3": "Partner and External Delays",
    "Pillar 4": "Compensation",
    "Pillar 5": "General / Minimal",
    "Support Quality": "Support Quality",
    "App / Tech Issues": "App / Tech Issues",
    "Partner & External Delays": "Partner and External Delays",
    "Partner and External Delays": "Partner and External Delays",
    "Compensation": "Compensation",
    "General / Minimal": "General / Minimal",
}
```

### Source: `rebuild_dashboard.py`
```python
def get_pillar_category(row):
        # Check pillar or pillar_name column
        raw_pillar = str(row.get("pillar_name", row.get("pillar", "")))
        if raw_pillar in PILLAR_NAME_FIX:
            return PILLAR_NAME_FIX[raw_pillar]
        
        # If Q3 text is missing or blank, assign to General / Minimal
        text = str(row.get("q3_text", "")).strip()
        if not text or text.lower() in ("nan", "none", ""):
            return "General / Minimal"
        return "General / Minimal"

    valid_df["dash_pillar"] = valid_df.apply(get_pillar_category, axis=1)

    # 3. Standardize Q1 (1-2★ vs 3-5★)
    def format_q1(r):
        if "csat_negative" in r and pd.notna(r["csat_negative"]):
            return "1-2\u2605" if r["csat_negative"] == 1 else "3-5\u2605"
        if "Q1" in r and pd.notna(r["Q1"]):
            return "1-2\u2605" if str(r["Q1"]).startswith("1-2") else "3-5\u2605"
        return "3-5\u2605"

    valid_df["Q1_fmt"] = valid_df.apply(format_q1, axis=1)

    # 4. Standardize Q2 (Yes vs No)
    def format_q2(val):
        if pd.isna(val):
            return "No"
        return "Yes" if str(val).strip() in ("1", "1.0", "Yes", "yes", "True") else "No"

    valid_df["Q2_fmt"] = valid_df["resolved"].apply(format_q2) if "resolved" in valid_df.columns else "No"

    # 5. Standardize Date
    date_col = "Date" if "Date" in valid_df.columns else "date"
    valid_df["Date_str"] = pd.to_datetime(valid_df[date_col]).dt.strftime("%Y-%m-%d")

    # 6. Build records
    rows = []
    for _, r in valid_df.sort_values("Date_str", ascending=False).iterrows():
        raw_text = r.get("q3_text", "")
        has_text = pd.notna(raw_text) and str(raw_text).strip() not in ("", "nan", "None")

        q3_text = str(raw_text).strip() if has_text else "[Rating Only \u2014 No Written Comment]"
        cluster = str(r.get("theme", "")) if has_text else "Rating Only"

        rows.append([
            str(r["dash_pillar"]),
            cluster,
            str(r["Date_str"]),
            str(r.get("market", "")),
            str(r.get("platform", "")),
            str(r["Q1_fmt"]),
            str(r["Q2_fmt"]),
            q3_text,
        ])

    header = '["Pillar","Cluster","Date","Market","Platform","Q1","Q2","Q3 Text"]'
    data_str = ",\n".join(
        "[" + ",".join(json.dumps(v, ensure_ascii=False) for v in row) + "]"
        for row in rows
    )
    
    q1_only_count = sum(1 for row in rows if row[7].startswith("[Rating Only"))
    print(f"  TRANSCRIPTS rows built: {len(rows):,}")
    print(f"    - With Q3 text:      {len(rows) - q1_only_count:,}")
    print(f"    - Rating only (Q1):  {q1_only_count:,}")

    return f"var TRANSCRIPTS=[\n{header},\n{data_str}\n];"
```

### Source: `rebuild_dashboard_DEFINITIVE.py`
```python
PILLAR_1_4       = {"Pillar 1","Pillar 2","Pillar 3","Pillar 4"}
PILLAR_NAME_FIX  = {
    # Human names (rows where pillar_name is already resolved)
    "Support Quality":           "Support Quality",
    "App / Tech Issues":         "App / Tech Issues",
    "Partner & External Delays": "Partner and External Delays",
    "Compensation":              "Compensation",
    # Pillar numbers → human names (rows where pillar_name was not resolved)
    "Pillar 1": "Support Quality",
    "Pillar 2": "App / Tech Issues",
    "Pillar 3": "Partner and External Delays",
    "Pillar 4": "Compensation",
}
MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
```

### Source: `rebuild_dashboard_DEFINITIVE.py`
```python
PILLAR_1_4_SET = {"Pillar 1","Pillar 2","Pillar 3","Pillar 4"}
PILLAR_NAME_FIX_FULL = {
    "Support Quality":"Support Quality",
    "App / Tech Issues":"App / Tech Issues",
    "Partner & External Delays":"Partner and External Delays",
    "Compensation":"Compensation",
    "Pillar 1":"Support Quality",
    "Pillar 2":"App / Tech Issues",
    "Pillar 3":"Partner and External Delays",
    "Pillar 4":"Compensation",
}
PILLAR_TO_CLUSTER = {
    "Support Quality":"Incorrect Advice Given",
    "App / Tech Issues":"System / Order Errors",
    "Partner and External Delays":"Traffic / External Delays",
    "Compensation":"Refund / Compensation",
}
MKT_COLORS_CL = {
    "UK":"#1565C0","CA":"#E65100","IE":"#2E7D32",
    "AT":"#6D28D9","DE":"#0369A1","SK":"#065F46","IL":"#92400E"
}
```

### Source: `rebuild_dashboard_DEFINITIVE_simplified.py`
```python
PILLAR_1_4 = {"Pillar 1","Pillar 2","Pillar 3","Pillar 4"}
```

### Source: `rebuild_dashboard_DEFINITIVE_simplified.py`
```python
PILLAR_NAME_FIX = {
    "Support Quality":           "Support Quality",
    "App / Tech Issues":         "App / Tech Issues",
    "Partner & External Delays": "Partner and External Delays",
    "Compensation":              "Compensation",
    "Pillar 1": "Support Quality",
    "Pillar 2": "App / Tech Issues",
    "Pillar 3": "Partner and External Delays",
    "Pillar 4": "Compensation",
}
```

### Source: `rebuild_v2.py`
```python
PILLAR_ORDER = [
    "Support Quality",
    "App / Tech Issues",
    "Partner and External Delays",
    "Compensation",
    "General / Minimal"
]
```

### Source: `rebuild_v2.py`
```python
PILLAR_COLORS = {
    "Support Quality": "#e74c3c",
    "App / Tech Issues": "#e67e22",
    "Partner and External Delays": "#16a085",
    "Compensation": "#2980b9",
    "General / Minimal": "#7f8c8d"
}
```

### Source: `rebuild_v2.py`
```python
pillars = {}
        for p in PILLAR_ORDER:
            sub = [t for t in rows if t["pl"] == p]
            stot = len(sub)
            sneg = sum(1 for t in sub if t["q1"] == "1-2★")
            spos = stot - sneg
            sres = sum(1 for t in sub if t["q2"] == "Yes")
            pillars[p] = {
                "total": stot,
                "share": round(stot / tot * 100, 1) if tot else 0.0,
                "neg": sneg,
                "pos": spos,
                "res": sres,
                "negPct": round(sneg / stot * 100, 1) if stot else 0.0,
                "posPct": round(spos / stot * 100, 1) if stot else 0.0,
                "resPct": round(sres / stot * 100, 1) if stot else 0.0
            }

        m_tot, m_neg, m_pos = {}, {}, {}
        for r in rows:
            m = r["m"]
            m_tot[m] = m_tot.get(m, 0) + 1
            if r["q1"] == "1-2★":
                m_neg[m] = m_neg.get(m, 0) + 1
            else:
                m_pos[m] = m_pos.get(m, 0) + 1

        t_neg = sum(m_neg.values()) or 1
        t_pos = sum(m_pos.values()) or 1

        m_neg_dict = {
            m: {"neg": m_neg.get(m, 0), "pos": m_pos.get(m, 0), "total": m_tot[m], "pct": round(m_neg.get(m, 0) / t_neg * 100, 1)}
            for m in m_tot
        }
        m_pos_dict = {
            m: {"neg": m_neg.get(m, 0), "pos": m_pos.get(m, 0), "total": m_tot[m], "pct": round(m_pos.get(m, 0) / t_pos * 100, 1)}
            for m in m_tot
        }

        return {
            "total": tot,
            "negQ1": neg,
            "posQ1": pos,
            "resCount": res,
            "negQ1Pct": round(neg / tot * 100, 1),
            "posQ1Pct": round(pos / tot * 100, 1),
            "resPct": round(res / tot * 100, 1),
            "marketNeg": m_neg_dict,
            "marketPos": m_pos_dict,
            "pillars": pillars
        }

    all_weeks = sorted(list(piv["w"].unique()))
    print(f"  Detected {len(all_weeks)} calendar weeks from {all_weeks[0]} to {all_weeks[-1]}")

    by_week_all = {w: compute_stats([t for t in transcripts_all if t["w"] == w]) for w in all_weeks}
    by_week_gold = {w: compute_stats([t for t in transcripts_gold if t["w"] == w]) for w in all_weeks}

    all_dates = piv["d"].str[:10].dropna()

    return {
        "weeks": all_weeks,
        "pillarOrder": PILLAR_ORDER,
        "pillarColors": PILLAR_COLORS,
        "dateRange": {"start": all_dates.min(), "end": all_dates.max()},
        "all": {
            "allTime": compute_stats(transcripts_all),
            "byWeek": by_week_all,
            "transcripts": transcripts_all
        },
        "gold": {
            "allTime": compute_stats(transcripts_gold),
            "byWeek": by_week_gold,
            "transcripts": transcripts_gold
        },
        "q1NoQ3": {
            "all": q1_only_all,
            "gold": q1_only_gold
        }
    }
```

---

## 3. Dynamic UI Keyword Extraction (`Q3 Transcripts` Topic Pills)

In addition to the static L1/L2 classification above, the dashboard dynamically extracts the **top 8 recurring pain-point keywords** from negative (`1–2★`) transcripts in any selected period/market slice:

- **Scope:** Negative Q1 (`1–2★`) transcripts within the active filter selection.
- **Tokenization:** Lowercased alphanumeric tokens of length `>= 4` characters (counted once per transcript to prevent single-courier spam from skewing topic frequency).
- **Excluded Stopwords:** `'the','and','for','that','this','with','you','are','not','have','but','from','they','was','were','when','what','your','can','all','there','their','been','has','had','very','just','more','some','into','out','only','get','got','about','also','even','still','much','too','our','its','how','why','who','which','will','would','could','should','order','orders','delivery','deliveries','courier','couriers','uber','stuart','justeat'`
