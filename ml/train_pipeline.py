"""
Educational Data Mining Pipeline for Student Academic Performance & Dropout Risk.
Implements all 5 methodology steps from the proposal:
  Step 1: Data Preprocessing & Feature Engineering (UCI Dropout + OULAD cross-validation)
  Step 2: Student Behavioral Clustering (K-Means + Elbow/Silhouette + Hierarchical Ward)
  Step 3: Association Rule Mining (Apriori & FP-Growth)
  Step 4: Predictive Classification & SMOTE Imbalance Handling (5-fold Stratified CV)
  Step 5: Decision Rule & SHAP Feature Importance Interpretation + Live Inference Export
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import numpy as np
import pandas as pd
from imblearn.over_sampling import SMOTE
from imblearn.pipeline import Pipeline as ImbPipeline
from mlxtend.frequent_patterns import apriori, association_rules, fpgrowth
from scipy.cluster.hierarchy import dendrogram, linkage
from sklearn.cluster import AgglomerativeClustering, KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import (
    accuracy_score,
    calinski_harabasz_score,
    confusion_matrix,
    davies_bouldin_score,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
    silhouette_score,
)
from sklearn.model_selection import StratifiedKFold
from sklearn.neighbors import KNeighborsClassifier
from sklearn.preprocessing import LabelEncoder, StandardScaler, label_binarize
from sklearn.tree import DecisionTreeClassifier, _tree
from sklearn.ensemble import RandomForestClassifier
from xgboost import XGBClassifier
import shap

ROOT = Path(__file__).resolve().parent.parent
UCI_PATH = ROOT / "data" / "uci" / "data.csv"
OULAD_DIR = ROOT / "data" / "oulad"
OUT_DIR = ROOT / "web" / "src" / "data"
OUT_DIR.mkdir(parents=True, exist_ok=True)


COURSE_LABELS = {
    33: "Biofuel Production Technologies",
    171: "Animation and Multimedia Design",
    8014: "Social Service (Evening)",
    9003: "Agronomy",
    9070: "Communication Design",
    9085: "Veterinary Nursing",
    9119: "Informatics Engineering",
    9130: "Equinculture",
    9147: "Management",
    9238: "Social Service",
    9254: "Tourism",
    9500: "Nursing",
    9556: "Oral Hygiene",
    9670: "Advertising and Marketing Management",
    9773: "Journalism and Communication",
    9853: "Basic Education",
    9991: "Management (Evening)",
}


def clean_uci_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df.columns = [c.strip().replace("\t", "") for c in df.columns]
    if "Nacionality" in df.columns:
        df = df.rename(columns={"Nacionality": "Nationality"})

    # Derived academic ratios & trend indicators (Methodology Step 1)
    s1_enr = df["Curricular units 1st sem (enrolled)"].replace(0, np.nan)
    s2_enr = df["Curricular units 2nd sem (enrolled)"].replace(0, np.nan)
    tot_enr = (
        df["Curricular units 1st sem (enrolled)"] + df["Curricular units 2nd sem (enrolled)"]
    ).replace(0, np.nan)

    df["Sem1 Approval Ratio"] = (
        df["Curricular units 1st sem (approved)"] / s1_enr
    ).fillna(0.0).clip(0.0, 1.0)
    df["Sem2 Approval Ratio"] = (
        df["Curricular units 2nd sem (approved)"] / s2_enr
    ).fillna(0.0).clip(0.0, 1.0)
    df["Overall Approval Ratio"] = (
        (
            df["Curricular units 1st sem (approved)"]
            + df["Curricular units 2nd sem (approved)"]
        )
        / tot_enr
    ).fillna(0.0).clip(0.0, 1.0)

    df["Semester Grade Trend"] = (
        df["Curricular units 2nd sem (grade)"] - df["Curricular units 1st sem (grade)"]
    )
    df["Mean Semester Grade"] = (
        df["Curricular units 1st sem (grade)"] + df["Curricular units 2nd sem (grade)"]
    ) / 2.0
    df["Eval Completion Ratio"] = (
        (
            df["Curricular units 1st sem (evaluations)"]
            + df["Curricular units 2nd sem (evaluations)"]
        )
        / tot_enr
    ).fillna(0.0).clip(0.0, 3.0)
    df["Financial Risk Index"] = (
        df["Debtor"] + (1 - df["Tuition fees up to date"])
    ).astype(float)
    return df


def build_feature_matrix(df: pd.DataFrame) -> tuple[pd.DataFrame, list[str]]:
    # Curated interpretable numerical + encoded features covering academic, engagement, demographic & socioeconomic dimensions
    feature_cols = [
        "Application order",
        "Daytime/evening attendance",
        "Previous qualification (grade)",
        "Admission grade",
        "Displaced",
        "Educational special needs",
        "Debtor",
        "Tuition fees up to date",
        "Gender",
        "Scholarship holder",
        "Age at enrollment",
        "International",
        "Curricular units 1st sem (credited)",
        "Curricular units 1st sem (enrolled)",
        "Curricular units 1st sem (evaluations)",
        "Curricular units 1st sem (approved)",
        "Curricular units 1st sem (grade)",
        "Curricular units 1st sem (without evaluations)",
        "Curricular units 2nd sem (credited)",
        "Curricular units 2nd sem (enrolled)",
        "Curricular units 2nd sem (evaluations)",
        "Curricular units 2nd sem (approved)",
        "Curricular units 2nd sem (grade)",
        "Curricular units 2nd sem (without evaluations)",
        "Unemployment rate",
        "Inflation rate",
        "GDP",
        "Sem1 Approval Ratio",
        "Sem2 Approval Ratio",
        "Overall Approval Ratio",
        "Semester Grade Trend",
        "Mean Semester Grade",
        "Eval Completion Ratio",
        "Financial Risk Index",
    ]
    return df[feature_cols].copy(), feature_cols


def run_clustering(X_scaled: np.ndarray, df: pd.DataFrame, feature_cols: list[str]) -> dict:
    # Select balanced academic & financial behavioral subset
    cluster_cols = [
        "Sem1 Approval Ratio",
        "Sem2 Approval Ratio",
        "Overall Approval Ratio",
        "Mean Semester Grade",
        "Semester Grade Trend",
        "Admission grade",
        "Age at enrollment",
        "Financial Risk Index",
        "Scholarship holder",
    ]
    idx = [feature_cols.index(c) for c in cluster_cols]
    X_beh = X_scaled[:, idx]

    elbow_curve = []
    best_k = 3
    best_sil = -1.0
    for k in range(2, 9):
        km = KMeans(n_clusters=k, random_state=42, n_init=20)
        labels = km.fit_predict(X_beh)
        sil = float(silhouette_score(X_beh, labels))
        ch = float(calinski_harabasz_score(X_beh, labels))
        db = float(davies_bouldin_score(X_beh, labels))
        elbow_curve.append(
            {
                "k": k,
                "inertia": round(float(km.inertia_), 2),
                "silhouette": round(sil, 4),
                "calinskiHarabasz": round(ch, 2),
                "daviesBouldin": round(db, 4),
            }
        )
        if k in (3, 4) and sil > best_sil:
            best_sil = sil
            best_k = k

    # Enforce k=3 behavioral clusters (High-Risk, Consistent/Transitional, High-Achieving)
    km_final = KMeans(n_clusters=3, random_state=42, n_init=30)
    km_labels = km_final.fit_predict(X_beh)

    # Sort clusters by Mean Semester Grade ascending so cluster 0=High-Risk, 1=Consistent, 2=High-Achieving
    order = np.argsort(
        [df.loc[km_labels == c, "Mean Semester Grade"].mean() for c in range(3)]
    )
    remap = {int(old): int(new) for new, old in enumerate(order)}
    km_labels_ordered = np.array([remap[int(l)] for l in km_labels])

    cluster_names = {
        0: "High-Risk Disengaged",
        1: "Consistent / Transitional",
        2: "High-Achieving Resilient",
    }
    cluster_descriptions = {
        0: "Severe credit failure or non-evaluation in early semesters, high debtor/tuition risk, steep grade drops.",
        1: "Moderate credit completion and steady grades; sensitive to course load, tuition strain, and age factors.",
        2: "High approval ratios across both semesters, strong grades, low financial risk, high scholarship rate.",
    }

    # Hierarchical clustering (Ward) comparison
    agg = AgglomerativeClustering(n_clusters=3, linkage="ward")
    agg_labels = agg.fit_predict(X_beh)
    agg_sil = float(silhouette_score(X_beh, agg_labels))

    # Build clean dendrogram on 48 stratified micro-centroids for crisp visualization
    rng = np.random.default_rng(42)
    sample_km = KMeans(n_clusters=36, random_state=42, n_init=10).fit(X_beh)
    Z = linkage(sample_km.cluster_centers_, method="ward")
    dendro = dendrogram(Z, no_plot=True)

    # PCA 2D projection for interactive cluster scatter (sample 750 stratified points)
    pca = PCA(n_components=2, random_state=42)
    coords = pca.fit_transform(X_beh)
    sample_indices = []
    for c in range(3):
        c_idx = np.where(km_labels_ordered == c)[0]
        take = min(250, len(c_idx))
        chosen = rng.choice(c_idx, size=take, replace=False)
        sample_indices.extend(chosen.tolist())

    scatter_points = []
    for i in sample_indices:
        scatter_points.append(
            {
                "id": int(i),
                "x": round(float(coords[i, 0]), 4),
                "y": round(float(coords[i, 1]), 4),
                "cluster": int(km_labels_ordered[i]),
                "clusterName": cluster_names[int(km_labels_ordered[i])],
                "target": str(df.iloc[i]["Target"]),
                "sem1Grade": round(float(df.iloc[i]["Curricular units 1st sem (grade)"]), 2),
                "sem2Grade": round(float(df.iloc[i]["Curricular units 2nd sem (grade)"]), 2),
                "approvalRatio": round(float(df.iloc[i]["Overall Approval Ratio"]), 3),
                "age": int(df.iloc[i]["Age at enrollment"]),
                "tuitionUpToDate": int(df.iloc[i]["Tuition fees up to date"]),
                "debtor": int(df.iloc[i]["Debtor"]),
            }
        )

    profiles = []
    for c in range(3):
        sub = df[km_labels_ordered == c]
        counts = sub["Target"].value_counts().to_dict()
        total = len(sub)
        profiles.append(
            {
                "clusterId": c,
                "name": cluster_names[c],
                "description": cluster_descriptions[c],
                "count": int(total),
                "sharePct": round(100.0 * total / len(df), 2),
                "dropoutRatePct": round(100.0 * counts.get("Dropout", 0) / total, 2),
                "enrolledRatePct": round(100.0 * counts.get("Enrolled", 0) / total, 2),
                "graduateRatePct": round(100.0 * counts.get("Graduate", 0) / total, 2),
                "avgSem1Approval": round(float(sub["Sem1 Approval Ratio"].mean()), 3),
                "avgSem2Approval": round(float(sub["Sem2 Approval Ratio"].mean()), 3),
                "avgGrade": round(float(sub["Mean Semester Grade"].mean()), 2),
                "avgAdmissionGrade": round(float(sub["Admission grade"].mean()), 2),
                "avgAge": round(float(sub["Age at enrollment"].mean()), 1),
                "debtorPct": round(100.0 * sub["Debtor"].mean(), 2),
                "tuitionUpToDatePct": round(100.0 * sub["Tuition fees up to date"].mean(), 2),
                "scholarshipPct": round(100.0 * sub["Scholarship holder"].mean(), 2),
            }
        )

    # Export cluster centroids in behavioral space for live assignment
    beh_scaler = StandardScaler().fit(df[cluster_cols])
    km_live = KMeans(n_clusters=3, random_state=42, n_init=30).fit(
        beh_scaler.transform(df[cluster_cols])
    )
    live_order = np.argsort(
        [df.loc[km_live.labels_ == c, "Mean Semester Grade"].mean() for c in range(3)]
    )
    ordered_centroids = km_live.cluster_centers_[live_order].tolist()

    return {
        "elbowCurve": elbow_curve,
        "kmeansSilhouette": round(float(silhouette_score(X_beh, km_labels_ordered)), 4),
        "hierarchicalSilhouette": round(agg_sil, 4),
        "pcaExplainedVariance": [round(float(v), 4) for v in pca.explained_variance_ratio_],
        "profiles": profiles,
        "scatterPoints": scatter_points,
        "dendrogram": {
            "icoord": [[round(float(v), 2) for v in row] for row in dendro["icoord"]],
            "dcoord": [[round(float(v), 2) for v in row] for row in dendro["dcoord"]],
            "ivl": dendro["ivl"],
        },
        "liveModel": {
            "featureNames": cluster_cols,
            "means": [round(float(x), 6) for x in beh_scaler.mean_],
            "scales": [round(float(x), 6) for x in beh_scaler.scale_],
            "centroids": [[round(float(v), 6) for v in c] for c in ordered_centroids],
            "clusterNames": [cluster_names[i] for i in range(3)],
        },
    }


def run_association_rules(df: pd.DataFrame) -> dict:
    # Discretize indicators into clean interpretable tiers (Methodology Step 3)
    tx = pd.DataFrame(index=df.index)
    tx["Sem1_Approval=Low(<50%)"] = df["Sem1 Approval Ratio"] < 0.5
    tx["Sem1_Approval=Mid(50-85%)"] = (df["Sem1 Approval Ratio"] >= 0.5) & (
        df["Sem1 Approval Ratio"] < 0.85
    )
    tx["Sem1_Approval=High(>=85%)"] = df["Sem1 Approval Ratio"] >= 0.85

    tx["Sem2_Approval=Low(<50%)"] = df["Sem2 Approval Ratio"] < 0.5
    tx["Sem2_Approval=High(>=85%)"] = df["Sem2 Approval Ratio"] >= 0.85

    tx["Sem1_Grade=Zero/Fail(<10)"] = df["Curricular units 1st sem (grade)"] < 10.0
    tx["Sem1_Grade=Passing(10-13.5)"] = (df["Curricular units 1st sem (grade)"] >= 10.0) & (
        df["Curricular units 1st sem (grade)"] < 13.5
    )
    tx["Sem1_Grade=High(>=13.5)"] = df["Curricular units 1st sem (grade)"] >= 13.5

    tx["Sem2_Grade=Zero/Fail(<10)"] = df["Curricular units 2nd sem (grade)"] < 10.0
    tx["Sem2_Grade=High(>=13.5)"] = df["Curricular units 2nd sem (grade)"] >= 13.5

    tx["Grade_Trend=Declining(<-1)"] = df["Semester Grade Trend"] < -1.0
    tx["Tuition_Fees=Overdue"] = df["Tuition fees up to date"] == 0
    tx["Tuition_Fees=UpToDate"] = df["Tuition fees up to date"] == 1
    tx["Debtor=Yes"] = df["Debtor"] == 1
    tx["Scholarship=Yes"] = df["Scholarship holder"] == 1
    tx["Scholarship=No"] = df["Scholarship holder"] == 0
    tx["Age_Tier=Mature(>=24)"] = df["Age at enrollment"] >= 24
    tx["Age_Tier=Traditional(<21)"] = df["Age at enrollment"] < 21
    tx["Gender=Male"] = df["Gender"] == 1
    tx["Gender=Female"] = df["Gender"] == 0
    tx["Attendance=Evening"] = df["Daytime/evening attendance"] == 0

    tx["Outcome=Dropout"] = df["Target"] == "Dropout"
    tx["Outcome=Enrolled"] = df["Target"] == "Enrolled"
    tx["Outcome=Graduate"] = df["Target"] == "Graduate"

    t0 = time.perf_counter()
    freq_apriori = apriori(tx, min_support=0.05, use_colnames=True, max_len=4)
    t_apriori = time.perf_counter() - t0

    t1 = time.perf_counter()
    freq_fpg = fpgrowth(tx, min_support=0.05, use_colnames=True, max_len=4)
    t_fpg = time.perf_counter() - t1

    rules_df = association_rules(freq_fpg, metric="confidence", min_threshold=0.55)
    # Keep rules predicting an outcome or strong behavioral patterns
    rules_df["consequents_list"] = rules_df["consequents"].apply(lambda s: sorted(list(s)))
    rules_df["antecedents_list"] = rules_df["antecedents"].apply(lambda s: sorted(list(s)))
    rules_df["is_outcome_rule"] = rules_df["consequents_list"].apply(
        lambda lst: len(lst) == 1 and lst[0].startswith("Outcome=")
    )

    outcome_rules = (
        rules_df[rules_df["is_outcome_rule"] & (rules_df["lift"] >= 1.2)]
        .sort_values(["lift", "confidence", "support"], ascending=False)
        .head(60)
    )

    formatted_rules = []
    for idx, row in outcome_rules.iterrows():
        formatted_rules.append(
            {
                "id": f"rule-{len(formatted_rules)+1}",
                "antecedents": row["antecedents_list"],
                "consequent": row["consequents_list"][0],
                "support": round(float(row["support"]), 4),
                "confidence": round(float(row["confidence"]), 4),
                "lift": round(float(row["lift"]), 3),
                "leverage": round(float(row["leverage"]), 4),
                "conviction": round(float(min(row["conviction"], 99.9)), 3)
                if np.isfinite(row["conviction"])
                else 99.9,
            }
        )

    return {
        "benchmark": {
            "minSupport": 0.05,
            "minConfidence": 0.55,
            "aprioriItemsets": int(len(freq_apriori)),
            "fpGrowthItemsets": int(len(freq_fpg)),
            "aprioriRuntimeMs": round(t_apriori * 1000, 2),
            "fpGrowthRuntimeMs": round(t_fpg * 1000, 2),
            "totalRulesFound": int(len(rules_df)),
            "outcomeRulesExported": int(len(formatted_rules)),
        },
        "rules": formatted_rules,
    }


def export_sklearn_tree(tree_obj, feature_names: list[str], n_classes: int) -> dict:
    tree_ = tree_obj.tree_
    feature_idx = tree_.feature
    threshold = tree_.threshold
    children_left = tree_.children_left
    children_right = tree_.children_right
    value = tree_.value

    def recurse(node_id: int) -> dict:
        if feature_idx[node_id] != _tree.TREE_UNDEFINED:
            return {
                "f": int(feature_idx[node_id]),
                "t": round(float(threshold[node_id]), 6),
                "l": recurse(int(children_left[node_id])),
                "r": recurse(int(children_right[node_id])),
            }
        raw = value[node_id][0]
        total = float(raw.sum()) or 1.0
        probs = [round(float(v / total), 5) for v in raw]
        return {"p": probs}

    return recurse(0)


def extract_human_decision_rules(tree_obj, feature_names: list[str], class_names: list[str]) -> list[dict]:
    tree_ = tree_obj.tree_
    rules = []

    def dfs(node: int, conditions: list[str]):
        if tree_.feature[node] != _tree.TREE_UNDEFINED:
            name = feature_names[tree_.feature[node]]
            thresh = tree_.threshold[node]
            dfs(int(tree_.children_left[node]), conditions + [f"{name} <= {thresh:.2f}"])
            dfs(int(tree_.children_right[node]), conditions + [f"{name} > {thresh:.2f}"])
        else:
            probs = tree_.value[node][0]
            total = int(tree_.n_node_samples[node])
            prob_sum = float(probs.sum()) or 1.0
            norm_probs = probs / prob_sum
            pred_idx = int(np.argmax(norm_probs))
            conf = float(norm_probs[pred_idx])
            if total >= 25 and conf >= 0.55 and len(conditions) <= 5:
                rules.append(
                    {
                        "conditions": conditions,
                        "prediction": class_names[pred_idx],
                        "samples": total,
                        "confidence": round(conf, 4),
                        "classDistribution": {
                            class_names[i]: int(round(norm_probs[i] * total)) for i in range(len(class_names))
                        },
                    }
                )

    dfs(0, [])
    rules.sort(key=lambda r: (r["confidence"], r["samples"]), reverse=True)
    return rules[:18]


def run_classification(X_df: pd.DataFrame, y_series: pd.Series, feature_cols: list[str]) -> dict:
    le = LabelEncoder()
    y = le.fit_transform(y_series)
    class_names = [str(c) for c in le.classes_]  # ['Dropout', 'Enrolled', 'Graduate']
    dropout_idx = class_names.index("Dropout")

    X = X_df.to_numpy(dtype=float)
    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

    model_defs = {
        "Decision Tree": lambda: DecisionTreeClassifier(
            max_depth=6, min_samples_leaf=12, random_state=42
        ),
        "KNN": lambda: KNeighborsClassifier(n_neighbors=11, weights="distance"),
        "Random Forest": lambda: RandomForestClassifier(
            n_estimators=180, max_depth=12, min_samples_leaf=4, random_state=42, n_jobs=-1
        ),
        "XGBoost": lambda: XGBClassifier(
            n_estimators=180,
            max_depth=5,
            learning_rate=0.07,
            subsample=0.85,
            colsample_bytree=0.85,
            random_state=42,
            eval_metric="mlogloss",
            n_jobs=-1,
        ),
    }

    benchmarks = []
    oof_probs_store = {}

    for name, builder in model_defs.items():
        oof_preds = np.zeros(len(y), dtype=int)
        oof_probs = np.zeros((len(y), len(class_names)), dtype=float)
        fold_times = []

        for train_idx, val_idx in skf.split(X, y):
            t0 = time.perf_counter()
            pipe = ImbPipeline(
                [
                    ("scaler", StandardScaler()),
                    ("smote", SMOTE(random_state=42)),
                    ("clf", builder()),
                ]
            )
            pipe.fit(X[train_idx], y[train_idx])
            oof_preds[val_idx] = pipe.predict(X[val_idx])
            oof_probs[val_idx] = pipe.predict_proba(X[val_idx])
            fold_times.append(time.perf_counter() - t0)

        oof_probs_store[name] = oof_probs
        acc = accuracy_score(y, oof_preds)
        macro_f1 = f1_score(y, oof_preds, average="macro")
        weighted_f1 = f1_score(y, oof_preds, average="weighted")
        per_class_p = precision_score(y, oof_preds, average=None)
        per_class_r = recall_score(y, oof_preds, average=None)
        per_class_f1 = f1_score(y, oof_preds, average=None)
        roc_auc_macro = roc_auc_score(y, oof_probs, multi_class="ovr", average="macro")
        cm = confusion_matrix(y, oof_preds).tolist()

        # ROC curve for Dropout class vs Rest (sampled to ~40 thresholds for sleek SVG plotting)
        y_bin = label_binarize(y, classes=list(range(len(class_names))))
        fpr, tpr, _ = roc_curve(y_bin[:, dropout_idx], oof_probs[:, dropout_idx])
        step = max(1, len(fpr) // 45)
        roc_points = [
            {"fpr": round(float(f), 4), "tpr": round(float(t), 4)}
            for f, t in zip(fpr[::step], tpr[::step])
        ]
        if roc_points[-1]["fpr"] != 1.0:
            roc_points.append({"fpr": 1.0, "tpr": 1.0})

        dropout_auc = roc_auc_score(y_bin[:, dropout_idx], oof_probs[:, dropout_idx])

        benchmarks.append(
            {
                "model": name,
                "accuracy": round(float(acc), 4),
                "macroF1": round(float(macro_f1), 4),
                "weightedF1": round(float(weighted_f1), 4),
                "dropoutRecall": round(float(per_class_r[dropout_idx]), 4),
                "dropoutPrecision": round(float(per_class_p[dropout_idx]), 4),
                "dropoutF1": round(float(per_class_f1[dropout_idx]), 4),
                "macroRocAuc": round(float(roc_auc_macro), 4),
                "dropoutRocAuc": round(float(dropout_auc), 4),
                "avgFoldTimeSec": round(float(np.mean(fold_times)), 3),
                "confusionMatrix": cm,
                "perClassMetrics": [
                    {
                        "className": class_names[i],
                        "precision": round(float(per_class_p[i]), 4),
                        "recall": round(float(per_class_r[i]), 4),
                        "f1": round(float(per_class_f1[i]), 4),
                    }
                    for i in range(len(class_names))
                ],
                "dropoutRocCurve": roc_points,
            }
        )

    # Fit full SMOTE-balanced final models for SHAP, Rules, and Live Inference Export
    full_scaler = StandardScaler()
    X_scaled = full_scaler.fit_transform(X)
    smote = SMOTE(random_state=42)
    X_res, y_res = smote.fit_resample(X_scaled, y)

    dt_full = DecisionTreeClassifier(max_depth=5, min_samples_leaf=20, random_state=42)
    dt_full.fit(X_res, y_res)
    # Extract rules on unscaled features for human interpretability
    dt_unscaled = DecisionTreeClassifier(max_depth=4, min_samples_leaf=25, random_state=42)
    dt_unscaled.fit(X, y)
    human_rules = extract_human_decision_rules(dt_unscaled, feature_cols, class_names)

    # Compact Random Forest (40 trees, depth 8) for ultra-fast live browser/API ensemble inference
    rf_live = RandomForestClassifier(
        n_estimators=40, max_depth=8, min_samples_leaf=5, random_state=42, n_jobs=-1
    )
    rf_live.fit(X_res, y_res)

    xgb_full = XGBClassifier(
        n_estimators=180,
        max_depth=5,
        learning_rate=0.07,
        subsample=0.85,
        colsample_bytree=0.85,
        random_state=42,
        eval_metric="mlogloss",
        n_jobs=-1,
    )
    xgb_full.fit(X_res, y_res)

    # Compute exact TreeSHAP on 600 stratified student samples
    rng = np.random.default_rng(42)
    shap_sample_idx = rng.choice(len(X_scaled), size=min(600, len(X_scaled)), replace=False)
    explainer = shap.TreeExplainer(xgb_full)
    shap_vals = explainer.shap_values(X_scaled[shap_sample_idx])
    # Handle shape: either list of (N, F) or array (N, F, C)
    if isinstance(shap_vals, list):
        shap_arr = np.stack(shap_vals, axis=-1)
    else:
        shap_arr = np.asarray(shap_vals)

    mean_abs_dropout = np.mean(np.abs(shap_arr[:, :, dropout_idx]), axis=0)
    mean_abs_overall = np.mean(np.abs(shap_arr), axis=(0, 2))
    signed_corr_dropout = []
    X_sub = X[shap_sample_idx]
    for f_i in range(len(feature_cols)):
        std_x = np.std(X_sub[:, f_i])
        if std_x > 1e-9:
            corr = np.corrcoef(X_sub[:, f_i], shap_arr[:, f_i, dropout_idx])[0, 1]
            signed_corr_dropout.append(0.0 if np.isnan(corr) else float(corr))
        else:
            signed_corr_dropout.append(0.0)

    feature_importance = []
    for f_i, fname in enumerate(feature_cols):
        feature_importance.append(
            {
                "feature": fname,
                "dropoutShap": round(float(mean_abs_dropout[f_i]), 4),
                "overallShap": round(float(mean_abs_overall[f_i]), 4),
                "xgbGainImportance": round(float(xgb_full.feature_importances_[f_i]), 4),
                "dropoutDirectionCorr": round(signed_corr_dropout[f_i], 3),
            }
        )
    feature_importance.sort(key=lambda r: r["dropoutShap"], reverse=True)

    # Export compact Random Forest trees (standardized input -> exact probabilities)
    # Plus signed feature directional weights for fast live SHAP approximation in TS
    exported_rf_trees = [
        export_sklearn_tree(est, feature_cols, len(class_names))
        for est in rf_live.estimators_
    ]

    # Sample 40 real students for interactive inspection & one-click loading in UI
    sample_students = []
    for target_label in class_names:
        sub_idx = np.where(y_series.values == target_label)[0]
        chosen = rng.choice(sub_idx, size=min(8, len(sub_idx)), replace=False)
        for idx in chosen:
            row = X_df.iloc[idx]
            sample_students.append(
                {
                    "id": int(idx),
                    "actualOutcome": target_label,
                    "courseCode": int(df.iloc[idx]["Course"]) if "Course" in df.columns else 9500,
                    "features": {col: round(float(row[col]), 4) for col in feature_cols},
                }
            )

    return {
        "classNames": class_names,
        "benchmarks": benchmarks,
        "humanDecisionRules": human_rules,
        "featureImportance": feature_importance,
        "liveInferenceArtifact": {
            "featureNames": feature_cols,
            "classNames": class_names,
            "scalerMeans": [round(float(x), 6) for x in full_scaler.mean_],
            "scalerScales": [round(float(x), 6) for x in full_scaler.scale_],
            "rfTrees": exported_rf_trees,
            "featureImportanceWeights": [
                {
                    "feature": col,
                    "weight": round(float(mean_abs_dropout[i]), 5),
                    "corr": round(float(signed_corr_dropout[i]), 4),
                }
                for i, col in enumerate(feature_cols)
            ],
        },
        "sampleStudents": sample_students,
    }


def run_oulad_validation() -> dict:
    info_path = OULAD_DIR / "studentInfo.csv"
    assess_path = OULAD_DIR / "studentAssessment.csv"
    vle_path = OULAD_DIR / "studentVle.csv"
    if not (info_path.exists() and assess_path.exists() and vle_path.exists()):
        return {"available": False}

    info = pd.read_csv(info_path)
    assess = pd.read_csv(assess_path)
    assess["score"] = pd.to_numeric(assess["score"], errors="coerce")
    vle = pd.read_csv(vle_path, usecols=["id_student", "code_module", "code_presentation", "date", "sum_click"])
    vle["sum_click"] = pd.to_numeric(vle["sum_click"], errors="coerce").fillna(0)
    vle["date"] = pd.to_numeric(vle["date"], errors="coerce")

    vle_agg = (
        vle.groupby(["id_student", "code_module", "code_presentation"], as_index=False)
        .agg(
            total_clicks=("sum_click", "sum"),
            active_days=("date", "nunique"),
            vle_interactions=("sum_click", "count"),
        )
    )
    assess_agg = (
        assess.groupby(["id_student"], as_index=False)
        .agg(
            avg_score=("score", "mean"),
            submitted_assessments=("id_assessment", "count"),
        )
    )
    merged = info.merge(
        vle_agg, on=["id_student", "code_module", "code_presentation"], how="left"
    ).merge(assess_agg, on="id_student", how="left")

    merged["total_clicks"] = merged["total_clicks"].fillna(0.0)
    merged["active_days"] = merged["active_days"].fillna(0.0)
    merged["vle_interactions"] = merged["vle_interactions"].fillna(0.0)
    merged["avg_score"] = merged["avg_score"].fillna(0.0)
    merged["submitted_assessments"] = merged["submitted_assessments"].fillna(0.0)

    # Harmonize OULAD 4 outcomes into 3 classes matching UCI framework:
    # Withdrawn -> Dropout, Fail -> Enrolled (At-Risk / Non-Completed), Pass/Distinction -> Graduate
    target_map = {
        "Withdrawn": "Dropout",
        "Fail": "Enrolled",
        "Pass": "Graduate",
        "Distinction": "Graduate",
    }
    merged["HarmonizedTarget"] = merged["final_result"].map(target_map)
    merged["imd_num"] = (
        merged["imd_band"]
        .astype(str)
        .str.extract(r"(\d+)")
        .astype(float)
        .fillna(50.0)
    )
    edu_map = {
        "No Formal quals": 0,
        "Lower Than A Level": 1,
        "A Level or Equivalent": 2,
        "HE Qualification": 3,
        "Post Graduate Qualification": 4,
    }
    merged["edu_level"] = merged["highest_education"].map(edu_map).fillna(2)
    age_map = {"0-35": 24, "35-55": 42, "55<=": 58}
    merged["age_num"] = merged["age_band"].map(age_map).fillna(24)
    merged["disability_num"] = (merged["disability"] == "Y").astype(int)

    oulad_features = [
        "num_of_prev_attempts",
        "studied_credits",
        "total_clicks",
        "active_days",
        "vle_interactions",
        "avg_score",
        "submitted_assessments",
        "imd_num",
        "edu_level",
        "age_num",
        "disability_num",
    ]
    X_o = merged[oulad_features].to_numpy(dtype=float)
    le = LabelEncoder()
    y_o = le.fit_transform(merged["HarmonizedTarget"])
    class_names = [str(c) for c in le.classes_]
    dropout_idx = class_names.index("Dropout")

    # 3-fold stratified CV for fast reliable cross-validation on 32,593 OULAD records
    skf = StratifiedKFold(n_splits=3, shuffle=True, random_state=42)
    models = {
        "Random Forest": RandomForestClassifier(
            n_estimators=120, max_depth=12, random_state=42, n_jobs=-1
        ),
        "XGBoost": XGBClassifier(
            n_estimators=140,
            max_depth=5,
            learning_rate=0.08,
            random_state=42,
            eval_metric="mlogloss",
            n_jobs=-1,
        ),
    }
    results = []
    for mname, clf in models.items():
        oof_pred = np.zeros(len(y_o), dtype=int)
        oof_prob = np.zeros((len(y_o), len(class_names)), dtype=float)
        for tr, va in skf.split(X_o, y_o):
            pipe = ImbPipeline(
                [("scaler", StandardScaler()), ("smote", SMOTE(random_state=42)), ("clf", clf)]
            )
            pipe.fit(X_o[tr], y_o[tr])
            oof_pred[va] = pipe.predict(X_o[va])
            oof_prob[va] = pipe.predict_proba(X_o[va])

        results.append(
            {
                "model": mname,
                "accuracy": round(float(accuracy_score(y_o, oof_pred)), 4),
                "macroF1": round(float(f1_score(y_o, oof_pred, average="macro")), 4),
                "dropoutRecall": round(
                    float(recall_score(y_o, oof_pred, average=None)[dropout_idx]), 4
                ),
                "macroRocAuc": round(
                    float(roc_auc_score(y_o, oof_prob, multi_class="ovr", average="macro")),
                    4,
                ),
            }
        )

    outcome_counts = merged["final_result"].value_counts().to_dict()
    engagement_by_outcome = []
    for res in ["Withdrawn", "Fail", "Pass", "Distinction"]:
        sub = merged[merged["final_result"] == res]
        engagement_by_outcome.append(
            {
                "outcome": res,
                "count": int(len(sub)),
                "avgClicks": round(float(sub["total_clicks"].mean()), 1),
                "avgActiveDays": round(float(sub["active_days"].mean()), 1),
                "avgAssessmentScore": round(float(sub["avg_score"].mean()), 1),
                "avgSubmitted": round(float(sub["submitted_assessments"].mean()), 1),
            }
        )

    return {
        "available": True,
        "totalRecords": int(len(merged)),
        "vleRawInteractions": int(len(vle)),
        "assessmentRawRows": int(len(assess)),
        "rawOutcomeCounts": {str(k): int(v) for k, v in outcome_counts.items()},
        "engagementByOutcome": engagement_by_outcome,
        "cvBenchmarks": results,
    }


def main():
    global df
    raw = pd.read_csv(UCI_PATH, sep=";")
    df = clean_uci_dataframe(raw)
    X_df, feature_cols = build_feature_matrix(df)

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X_df)

    print(f"Loaded UCI Dropout dataset: {df.shape[0]} rows, {len(feature_cols)} engineered features")

    clustering_out = run_clustering(X_scaled, df, feature_cols)
    print("Completed Step 2: K-Means + Hierarchical clustering")

    rules_out = run_association_rules(df)
    print("Completed Step 3: Apriori & FP-Growth association rule mining")

    clf_out = run_classification(X_df, df["Target"], feature_cols)
    print("Completed Steps 4 & 5: 5-fold CV classification + TreeSHAP + rules")

    oulad_out = run_oulad_validation()
    print(f"Completed OULAD cross-validation: available={oulad_out.get('available')}")

    target_counts = df["Target"].value_counts().to_dict()

    # Course-level risk breakdown for rich interactive exploration
    course_stats = []
    for code, grp in df.groupby("Course"):
        tc = grp["Target"].value_counts().to_dict()
        total = len(grp)
        course_stats.append(
            {
                "courseCode": int(code),
                "courseName": COURSE_LABELS.get(int(code), f"Program {code}"),
                "totalStudents": int(total),
                "dropoutPct": round(100.0 * tc.get("Dropout", 0) / total, 1),
                "enrolledPct": round(100.0 * tc.get("Enrolled", 0) / total, 1),
                "graduatePct": round(100.0 * tc.get("Graduate", 0) / total, 1),
                "avgSem1Grade": round(float(grp["Curricular units 1st sem (grade)"].mean()), 2),
                "avgApprovalRatio": round(float(grp["Overall Approval Ratio"].mean()), 3),
            }
        )
    course_stats.sort(key=lambda c: c["dropoutPct"], reverse=True)

    summary_payload = {
        "datasetSummary": {
            "name": "Predict Students' Dropout and Academic Success (UCI ID 697)",
            "totalStudents": int(len(df)),
            "rawAttributes": 36,
            "engineeredFeatures": len(feature_cols),
            "missingValues": int(df.isna().sum().sum()),
            "classDistribution": [
                {
                    "label": label,
                    "count": int(target_counts.get(label, 0)),
                    "percentage": round(100.0 * target_counts.get(label, 0) / len(df), 2),
                }
                for label in ["Dropout", "Enrolled", "Graduate"]
            ],
            "courseBreakdown": course_stats,
        },
        "clustering": {k: v for k, v in clustering_out.items() if k != "liveModel"},
        "associationRules": rules_out,
        "classification": {k: v for k, v in clf_out.items() if k != "liveInferenceArtifact"},
        "ouladValidation": oulad_out,
    }

    live_model_payload = {
        "classification": clf_out["liveInferenceArtifact"],
        "clustering": clustering_out["liveModel"],
    }

    (OUT_DIR / "mining-results.json").write_text(
        json.dumps(summary_payload, separators=(",", ":")), encoding="utf-8"
    )
    (OUT_DIR / "live-model.json").write_text(
        json.dumps(live_model_payload, separators=(",", ":")), encoding="utf-8"
    )
    print(f"Exported mining-results.json and live-model.json to {OUT_DIR}")


if __name__ == "__main__":
    main()
