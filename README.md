# EduPulse Analytics — Student Academic Performance & Dropout Risk Mining

Full-stack Educational Data Mining (EDM) platform implementing clustering, frequent pattern association rule mining, SMOTE-balanced classification, TreeSHAP interpretability, and live early-warning risk scoring.

## Architecture & Methodology

1. **Data Preprocessing & Feature Engineering (`ml/train_pipeline.py`)**
   - Primary dataset: **UCI Predict Students' Dropout and Academic Success** (ID 697, 4,424 records, 36 raw attributes).
   - Cross-validation dataset: **Open University Learning Analytics Dataset (OULAD)** (32,593 enrollments aggregated across `studentInfo`, `studentAssessment`, and `studentVle`).
   - Engineered features: semester approval ratios, semester grade trend, mean grade, evaluation completion ratio, and financial risk index.

2. **Student Behavioral Clustering**
   - K-Means clustering across $k=2 \dots 8$ evaluated with Elbow Inertia, Silhouette Score, Calinski-Harabasz, and Davies-Bouldin.
   - Ward Hierarchical Clustering dendrogram comparison.
   - 2D PCA interactive scatter projection across High-Risk Disengaged, Consistent/Transitional, and High-Achieving Resilient cohorts.

3. **Association Rule Mining (Apriori & FP-Growth)**
   - Discretized academic, financial, and demographic indicators mined with `mlxtend` Apriori and FP-Growth (`min_support=0.05`, `min_confidence=0.55`).

4. **Predictive Classification & TreeSHAP Explainability**
   - 5-fold Stratified Cross-Validation with fold-isolated SMOTE oversampling comparing **Decision Tree**, **KNN**, **Random Forest**, and **XGBoost**.
   - Global TreeSHAP feature importance, ROC-AUC curves, confusion matrices, and extracted Decision Tree IF-THEN rules.

5. **Interactive Next.js Web Application (`web/`)**
   - Live single-student & batch CSV early-warning inference via `POST /api/predict`.
   - Interactive cluster scatter, Ward dendrogram, rule filtering explorer, ROC/confusion matrix dashboards, and OULAD LMS engagement comparison.
