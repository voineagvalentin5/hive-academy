#!/bin/bash
# NOAA NCEI ETOPO 2022 60" ice-surface relief, every 30th cell (0.5 deg), from the NOAA PIFSC OceanWatch ERDDAP mirror.
curl -sS -m 900 -o etopo_2022_60s_stride30.csv "https://oceanwatch.pifsc.noaa.gov/erddap/griddap/ETOPO_2022_v1_60s.csv?z%5B0%3A30%3A10799%5D%5B0%3A30%3A21599%5D"
