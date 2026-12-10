#!/bin/bash
# OSCAR 5-day, 1992-2018 (ESR via NOAA PIFSC ERDDAP), every 6th time step (~monthly), 1-degree stride
for y in 2008 2009 2010 2011 2012 2013 2014 2015 2016 2017; do
  f=oscar/oscar_$y.nc
  [ -s $f ] && continue
  q="u%5B(${y}-01-01):6:(${y}-12-31)%5D%5B0%5D%5B0:3:480%5D%5B0:3:1079%5D,v%5B(${y}-01-01):6:(${y}-12-31)%5D%5B0%5D%5B0:3:480%5D%5B0:3:1079%5D"
  curl -sS -m 900 -o $f -w "$y %{http_code} %{size_download}\n" "https://oceanwatch.pifsc.noaa.gov/erddap/griddap/yearly_336c_0b32_9cd3.nc?$q"
done
echo done
