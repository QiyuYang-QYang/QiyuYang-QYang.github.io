---
title: Integrative Agentic Workflow for Clinical Prognosis Outcome Prediction in ICH
year: "2026"
tags: LLM Agent · Harness Engineering · Clinical AI · Evaluation
where: Shenzhen Research Institute of Big Data · CUHK-SZ
order: 1
---
## Summary

An LLM agent that predicts how well a patient will recover from a spontaneous brain hemorrhage, measured by the Glasgow Outcome Scale (GOS) at discharge, from the CT scan and clinical record taken at admission. The agent calls a set of tools to examine each case in depth and from several angles: machine-learning prediction, statistical analysis, and retrieval of similar past patients. The LLM then integrates this evidence into an outcome prediction, a severity assessment, and a report of its uncertainty. The manuscript is under review (*npj Digital Medicine*).



![](/media/work/sich-copilot.webp)

## My contribution

I designed a uniform interface for the agent: a harness that assembles the prompt dynamically from each tool's call schema, the system prompt, and the user prompt. The same schemas are embedded in the prompt and used to validate each tool's output, so malformed calls are prevented upfront rather than caught after the fact. New tools can be plugged in without rewriting the agent, and the framework can be carried over to other clinical problems.

I also reframed patient retrieval. Instead of matching patients by text similarity, I used contrastive learning to build an embedding space in which patients are arranged by outcome, so that neighbors tend to recover in similar ways. This made the retrieved cases more stable, and the evidence the LLM received more consistent.

Clinical outcome assessment is not purely objective: the same case can be graded differently depending on how a clinician weighs theory against experience, and much of that reasoning is never written down. To reflect this, I designed the context to be less prescriptive. Rather than ordering the LLM toward an answer, it makes this uncertainty explicit, which gives the agent a way to balance caution and autonomy, something I consider central to designing clinical agents.

## Thoughts and next steps

Clinical datasets are often small and unevenly distributed across outcome categories. Under these conditions, a model can improve its overall accuracy while becoming less reliable on the very cases that are hardest to predict. I therefore see the choice of evaluation metrics as part of the modeling problem itself. We used weighted precision, recall, and F1-score to summarize performance under the observed patient distribution. Macro averages gave each GOS grade equal weight, while per-class scores showed which grades the model tended to miss or overpredict. Top-1 accuracy measured how often the first prediction was correct. Top-2 coverage showed how often the observed grade appeared among the two candidates. We compared both with their balanced counterparts to see whether the benefit of a second prediction extended to less common grades. Since GOS is ordinal, we also examined how far predictions missed the mark. Quadratic weighted kappa measured agreement beyond chance with a greater penalty for larger discrepancies. MAE gave the average absolute error in grades, RMSE placed greater weight on large errors, and the large-error rate counted the proportion of predictions off by two or more grades. For binary prognosis, sensitivity and specificity measured how often we correctly identified favorable (GOS 4–5) and unfavorable (GOS 1–3) outcomes, respectively, while accuracy summarized overall correctness. For the imaging classification tasks, we used AUC to assess discrimination across decision thresholds. Looking at these measures together helped us check whether tuning for one score came at the cost of missing rare outcomes or making more severe errors.

The core difficulty is a mismatch between features and labels. All inputs are captured at admission; the label is assigned at discharge. What happens in between, including hematoma expansion, treatment response and complications, is unobserved. Patients with near-identical admission profiles reach different outcomes, and in our analysis real outcomes were markedly more dispersed than predictions within the same tool-signal region. This sets a ceiling that further modeling of the admission snapshot cannot lift, and suggests such systems should be evaluated on how faithfully they represent outcome uncertainty, not only on exact-grade accuracy.

A natural extension is to model prognosis as a trajectory rather than an endpoint: generating a distribution over a patient's future states (hematoma volume, GCS, complications) and updating it as new observations arrive. This requires longitudinal data and trajectory-level evaluation, but better matches how prognosis is actually revised in clinical care.