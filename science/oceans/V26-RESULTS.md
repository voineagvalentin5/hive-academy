# V26 historical pilot — actual acquisition result
The fixed historical pilot run https://github.com/voineagvalentin5/hive-academy/actions/runs/48592261242 completed successfully. Both HYCOM and NOAA GDP files were downloaded. No acquisition errors. 25 accepted observations from 5 platforms after screening; 17 matched the end-state window. Velocity only.
- Sample-weighted RMSE: model 0.5461419307847362 m/s, persistence 0.6868225985056523 m/s; skill 0.36770188061211007.
- Platform-weighted RMSE: model 0.5105189586035658 m/s, persistence 0.6391234151836998 m/s; skill 0.36195061902545755.
- Descriptive platform-cluster bootstrap interval: [-0.009656382354245263, 0.43990840112891205], 1000 replicates. Includes zero. Not a demonstrated statistically significant or general forecasting improvement.
- HYCOM SHA-256: 5653842de8fd9d91590606ef58ea5ccc00515b2b67970de684b1ccd3077c09ed
- NOAA GDP SHA-256: c51eb993a4d8b6f9b58c0f2e2a654387006b0da60975c2e19d566d82344bc175
See V26-VALIDATION.md for the frozen design. Idealized truncated column, unforced sensitivity run, uncertain assimilation independence, closed boundaries and depth representativeness preclude a general forecast skill claim. No temperature or salinity validation samples in this run.
