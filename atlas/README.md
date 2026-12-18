# Annual VNciv indicators

The Worker consumes only the normalized vectors in annual.json. Vector offsets are
defined in annual.mjs. A missing position or null means unavailable. Do not
interpolate, rebalance totals or estimate missing values from subsequent years.

- 2006–2019: Statistical Yearbook of Viet Nam, editions 2009, 2011, 2014, 2015,
  2018 and 2021. Normalize average population to people, paddy and fishery
  production to tonnes, nominal retail goods and services to billion VND,
  and passengers carried to trips. Sum additive values for each region using
  the current province's constituent codes. Keep the five pre-transfer rows
  for 2006–07 separately because the 2008 transfer crossed province boundaries.
  Current codes 01 and 25 have no comparable totals for those two years.
- 2020 onward: Statistical Yearbook of Viet Nam 2025, tables 6, 9, 42, 43, 50,
  79, 112, 117, 123, 125, 130, 134 and 175. Read the published 34-region
  series directly. Subtract 100 from the previous-year GRDP index. Preserve
  reported ratios and the published national totals. Passenger totals may
  include central carriers. 2025 observations are preliminary.
- Additional country indicators use World Development Indicators, country VNM,
  series NY.GDP.MKTP.CN (divide by 1e9), NY.GDP.MKTP.KD.ZG, AG.LND.FRST.K2
  and IT.NET.BBND.P2. Series end in different years.
- Power site counts use the atlas inventory by commissioning year. These
  are partial and do not measure capacity or operating status.

After updates run `node scripts/build-atlas.mjs` and `node --test tests/*.test.mjs`
to check the shape, region coverage, population baseline and annual reconciliation.
