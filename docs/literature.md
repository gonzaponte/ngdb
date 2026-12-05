# Literature for electron transport, scintillation, and optics

This collection covers detector measurements in noble gases, liquids, and
mixtures. The first imports add liquid argon and xenon electron transport,
scintillation benchmarks for liquid argon and gaseous xenon, and phase
refractive index and attenuation for liquid xenon. The tables identify exact
data files, paper tables, or figures to start from.

## Electron transport

| Medium and observables                                                      | Data and collection status                                                                                                                                                                                                | Source                                                                                                                                    |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Liquid Xe, electron drift velocity and longitudinal diffusion at 25–75 V/cm | Author CSVs imported unchanged under CC BY 4.0. The paper also reports electron lifetime during successive purification runs. Keep lifetime with its purity history.                                                      | [Baudis et al., Xenoscope (2023)](https://doi.org/10.1140/epjc/s10052-023-11823-1), [author data](https://doi.org/10.5281/zenodo.8171063) |
| Liquid Ar, longitudinal electron diffusion                                  | Table 5 imported. Its error bars cover the fit and drift velocity contributions. The paper discusses additional systematics and energy selection.                                                                         | [DarkSide-50 (2018), Table 5](https://arxiv.org/html/1802.01427v2#S3.T5)                                                                  |
| Liquid Xe, drift velocity and transverse diffusion at 20–615 V/cm           | The 380 V/cm benchmarks are imported with reported uncertainties. The other field points are plotted in Figures 5 and 7. Figure 5 distinguishes the two drift-time methods.                                               | [EXO-200 (2017)](https://doi.org/10.1103/PhysRevC.95.025502), [full text](https://arxiv.org/html/1609.04467)                              |
| Liquid Ar, longitudinal diffusion at 100–2,000 V/cm                         | Use the photocathode measurements. The same paper includes gaseous argon drift velocity and longitudinal diffusion, which belong in separate gas records.                                                                 | [Li et al. (2016)](https://arxiv.org/abs/1508.07059)                                                                                      |
| Gas Xe, drift velocity and both diffusion directions at 7.2 and 9.1 bar     | Tables 2 and 3 imported as both analyses in each pressure group. Each run keeps its reported field uncertainty and conditions. Drift velocity and transverse diffusion remain candidates for collection from the figures. | [NEXT-White (2018), full text](https://arxiv.org/html/1804.01680)                                                                         |
| Gas Xe and Xe–He, drift velocity and longitudinal diffusion                 | Figures 7 and 8 give the pure gas and mixture transport curves. Figure 9 gives the temperature-normalized spatial spread. All are digitized with plotted errors and nominal pressure labels.                              | [McDonald et al. (2019)](https://arxiv.org/abs/1902.05544)                                                                                |
| Gas He, Ne, Ar, Kr, and Xe, swarm transport                                 | Use LXCat to locate gas-specific swarm measurements and their contributors. Cite the individual dataset and underlying paper. Identify computed swarm curves separately.                                                  | [LXCat project](https://us.lxcat.net/home/), [data types](https://nl.lxcat.net/data/set_type.php)                                         |

## Scintillation

| Medium and observables                                                                | Data and collection status                                                                                                                                                                                       | Source                                                                                                                                            |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Liquid Ar, relative nuclear recoil scintillation efficiency                           | Table 2 imported with separate statistical and total systematic errors. The normalization is the response to a 59.5 keV americium-241 gamma ray at zero field.                                                   | [ARIS (2018), Table 2](https://arxiv.org/html/1801.06653v2#S7.T2)                                                                                 |
| Liquid Ar and Xe, absolute scintillation yield                                        | Reference for absolute photon yield under several excitation conditions. Keep the exciting particle, energy, and field attached to each result.                                                                  | [Doke et al. (2002)](https://doi.org/10.1143/JJAP.41.1538)                                                                                        |
| Liquid Ar and dilute liquid Ar–Xe, vacuum ultraviolet and infrared yields and spectra | Pure Ar photon yield imported for the electron beam and stated spectral band. The mixture spectra, yields, and timing are separate candidates for collection.                                                    | [Neumeier et al. (2015), full text](https://arxiv.org/html/1511.07723)                                                                            |
| Gas Xe, absolute primary scintillation                                                | The pooled energy per photon with the second and third continua included is imported. The paper reports other continuum selections and energy-dependent results separately.                                      | [Henriques et al. (2024)](https://doi.org/10.1088/1475-7516/2024/06/041), [full text](https://arxiv.org/html/2309.14202)                          |
| Liquid Xe, low-energy electronic recoil scintillation                                 | Compton-coincidence response versus electronic recoil energy. Record the reference used to normalize the relative light yield.                                                                                   | [Aprile et al. (2012)](https://arxiv.org/abs/1209.3658)                                                                                           |
| Liquid Ar and Xe, scintillation decay                                                 | Time profiles and their dependence on ionization density. Record the excitation and fitted component for each lifetime.                                                                                          | [Hitachi et al. (1983)](https://doi.org/10.1103/PhysRevB.27.5279)                                                                                 |
| Liquid Ar, VUV scintillation decay after electron excitation                          | At 126.8 nm, the reported slow time constant is 1300 ± 60 ns and the fast time has a resolution-limited upper bound of 6.2 ns. Both are imported.                                                                | [Heindl et al. (2010), Figure 3 and text](https://arxiv.org/pdf/1511.07718v1#page=3)                                                              |
| Liquid Ar, wavelength-resolved timing under ion beams                                 | Table 2 imported for proton, sulfur, and gold excitation. Proton and sulfur have singlet and triplet decay times, a recombination time parameter, and a singlet-to-triplet ratio. Gold has only the singlet fit. | [Hofmann et al. (2013), Table 2](https://link.springer.com/article/10.1140/epjc/s10052-013-2618-0/tables/2)                                       |
| Liquid Ar with dissolved nitrogen, scintillation quenching                            | The rate constant and its statistical error are imported from the Table 2 pulse fit. The rate measures the effect of nitrogen on scintillation before photons are emitted.                                       | [Acciarri et al. (2010), Table 2](https://arxiv.org/pdf/0804.1217#page=16)                                                                        |
| Liquid Xe, nuclear recoil scintillation timing                                        | Zero-field triplet decay time and singlet light fraction imported. The fitted sample spans 6.3–40 keV nuclear recoil energy. The singlet lifetime is an input taken from prior work.                             | [XMASS-I (2018), Section 4.1](https://arxiv.org/html/1809.05988v2#S4.SS1)                                                                         |
| Liquid Ne and superfluid helium-4, electronic and nuclear recoil response             | Measurements of detected photoelectrons and relative recoil yields. The neon paper also reports timing and its temperature and pressure dependence.                                                              | [Lippincott et al. (2012)](https://arxiv.org/abs/1111.3260), [Adams et al. (2022)](https://arxiv.org/abs/2108.02176)                              |
| Gas Kr and Xe, electroluminescence                                                    | Secondary light yield versus reduced field. Keep the normalization per drifting electron and the path length or gas density convention.                                                                          | [Mano et al., Kr](https://doi.org/10.1016/j.physletb.2021.136782), [Monteiro et al., Xe](https://arxiv.org/abs/physics/0702142)                   |
| Gas Xe, primary and secondary time profiles and spectral bands                        | Time and band-resolved measurements of S1 and S2. Retain the optical band, field, pressure, and excitation for each result.                                                                                      | [Leardini et al. (2022)](https://doi.org/10.1140/epjc/s10052-022-10385-y)                                                                         |
| Liquid Ar–Xe, yield and timing in a large detector                                    | Light collection and wavelength shifting versus xenon addition up to 18.8 ppm in a run with nitrogen contamination. Retain the actual detector and impurity conditions.                                          | [ProtoDUNE-SP (2024)](https://arxiv.org/abs/2402.01568)                                                                                           |
| Liquid Ar, scintillation and photon transport from pulse shapes                       | Fits to measured time profiles constrain scintillation and optical parameters together. Record model-dependent estimates separately from direct measurements.                                                    | [CCM Collaboration](https://doi.org/10.1103/34mf-z6l9), [accepted manuscript](https://lss.fnal.gov/archive/2025/pub/fermilab-pub-25-0463-ppd.pdf) |

## Optical properties and emission spectra

| Medium and observables                                                 | Data and collection status                                                                                                                                                                                 | Source                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Liquid Xe, phase refractive index and attenuation at 178 nm            | Both measurements imported. The attenuation result includes unresolved absorption and scattering contributions.                                                                                            | [Solovov et al. (2004)](https://arxiv.org/abs/physics/0307044)                                                                                                                                                                                              |
| Liquid Xe, scintillation absorption during purification                | The reported pre-purification absorption length and 100 cm lower limit at 90% confidence after purification and detector changes are imported. The fits account for elastic scattering.                    | [Baldini et al. (2005)](https://doi.org/10.1016/j.nima.2005.02.029)                                                                                                                                                                                         |
| Condensed noble gases, phase refractive index                          | The 178 K liquid Xe table is imported from a CC0 transcription. Use the original measurement and the versioned data file when adding other states.                                                         | [Sinnock and Smith (1969)](https://doi.org/10.1103/PhysRev.181.1297), [compiled file](https://raw.githubusercontent.com/polyanskiy/refractiveindex.info-database/37773dce8128ccabcd9d5108d9958d6041244661/database/data/main/Xe/nk/Sinnock-liquid-178K.yml) |
| Liquid Ar, VUV emission band                                           | Peak at 126.8 nm and FWHM of 7.8 nm imported from the text for 85 K liquid argon under continuous 12 keV electron excitation.                                                                              | [Heindl et al. (2010), Figure 1 and text](https://arxiv.org/pdf/1511.07718v1#page=2)                                                                                                                                                                        |
| Liquid Xe, calibrated VUV emission band                                | Gaussian center and width imported with separate statistical and systematic errors in the fit’s wavenumber coordinates and in the published wavelength equivalents.                                        | [Fujii et al. (2015)](https://doi.org/10.1016/j.nima.2015.05.065)                                                                                                                                                                                           |
| Liquid Ar, inverse group velocity near the scintillation band          | NGDB already includes the measured inverse group velocity and the paper's derived phase index and Rayleigh length. Keep their origins distinct.                                                            | [Babicz et al. (2020)](https://doi.org/10.1088/1748-0221/15/09/P09009)                                                                                                                                                                                      |
| Liquid Ar, VUV attenuation                                             | The 2015 transmission study’s conservative 1.10 m lower limit for the 122–135 nm scintillation band is imported. The 2012 study gives wavelength-resolved transmission and xenon-related absorption bands. | [Neumeier et al. (2015)](https://arxiv.org/abs/1511.07726), [2012 study](https://doi.org/10.1140/epjc/s10052-012-2190-z)                                                                                                                                    |
| Liquid Ar with dissolved nitrogen, VUV absorption                      | The final absorption strength and corrected molecular cross section from Table 1 are imported. Both describe the argon scintillation band near 128 nm.                                                     | [Jones et al. (2013)](https://arxiv.org/abs/1306.4605v2), [journal erratum](https://doi.org/10.1088/1748-0221/8/09/E09001)                                                                                                                                  |
| Liquid Ar–Xe, effective attenuation, timing and detected light yield   | Table 2’s six stable runs are imported against target xenon mass fraction. Table 1’s three measured liquid-phase concentrations are attached with their uncertainties.                                     | [Vogl et al. (2022), Tables 1 and 2](https://par.nsf.gov/servlets/purl/10447788#page=8)                                                                                                                                                                     |
| Liquid and solid Ar and Xe, optical dispersion and Rayleigh scattering | Sellmeier fits and Rayleigh calculations based on earlier measurements. Export the model and mark extrapolation to shorter wavelengths.                                                                    | [Grace et al. (2017)](https://www.sciencedirect.com/science/article/pii/S0168900217306848)                                                                                                                                                                  |

## Priorities for the next imports

1. **Gas transport.** Seek author tables to replace the figure digitizations.
   Keep plain `E/P`
   distinct from NEXT-White's `E*/P`, which corrects for temperature and gas
   compressibility, and from density-reduced field `E/N`. Keep spatial spread
   per square root of drift distance distinct from diffusion in area per time.
   Record field uncertainties separately from transport uncertainties.
2. **Spectra and lifetimes.** Request numerical spectrum and time-profile
   files where possible. Retain excitation, integration range, wavelength
   response corrections, and the normalization of each spectrum. Register
   detected photoelectron yield and secondary electroluminescence separately
   from intrinsic primary photon yield.
3. **Impurity and mixture measurements.** Record the reported concentration
   basis and phase, including residual nitrogen or xenon where relevant.
   Distinguish bulk attenuation, absorption, Rayleigh scattering, and
   detector-specific effective attenuation. Keep one-sided limits as limits.

For figure-only results, look for a data deposit or ask the authors for the
underlying numbers before digitizing. Record the figure, series, extraction
method, and any uncertainty introduced by digitization. See the [contribution
guide](contributing.md) for catalog requirements.

### Reproducing the McDonald figure digitization

The extraction script uses the Figure 8 asset `HeliumPlots.pdf` from the
[versioned arXiv source archive](https://arxiv.org/src/1902.05544v4).
It calibrates to the visible grid, identifies data markers by color and
shape, checks both error bars at each marker, and excludes the dashed
Magboltz curves. It only accepts the matching source file checksum. The
Figure 9 script keeps the published field coordinates on a separate axis.
For example, the 10 vol% helium series at nominal 3 bar starts at about
19.92 V/(cm·bar) in Figure 8 and 19.46 V/(cm·bar) in Figure 9. The catalog
retains both values as plotted.

With PyMuPDF 1.26.7 installed in a Python environment, run these commands
from the repository root.

```sh
curl -fsSL https://arxiv.org/src/1902.05544v4 -o /tmp/mcdonald-source.tar.gz
tar -xOzf /tmp/mcdonald-source.tar.gz HeliumPlots.pdf > /tmp/HeliumPlots.pdf
mkdir -p /tmp/ngdb-mcdonald
python scripts/import/mcdonald-figure8.py /tmp/HeliumPlots.pdf /tmp/ngdb-mcdonald
mkdir -p /tmp/ngdb-mcdonald-figures
tar -xzf /tmp/mcdonald-source.tar.gz -C /tmp/ngdb-mcdonald-figures \
  100XE00HE-VEL.pdf 100XE00HE-DIFL.pdf XEHE-DIFL-STAR-2.pdf
python scripts/import/mcdonald-figures7-and9.py /tmp/ngdb-mcdonald-figures /tmp/ngdb-mcdonald
```

The generated files can be compared with the corresponding CSVs in
`data/datasets/files/`. The catalog distinguishes the digitized measurements
in Figures 7 and 8 from the digitized derived spatial spreads in Figure 9.
