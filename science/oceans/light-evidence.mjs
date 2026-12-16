export default {
  "schema": 1,
  "id": "ocean-light",
  "title": "Light beneath the surface",
  "components": [
    {
      "name": "RGB transmission",
      "kind": "analytical",
      "description": "T = exp(-c z), with physical depth in meters and illustrative extinction coefficients in inverse meters.",
      "limits": [
        "Three broad RGB channels; not measured spectral optical properties."
      ]
    },
    {
      "name": "Spectral surface and caustics",
      "kind": "numerical",
      "description": "Shared Phillips FFT surface and Snell-ray receiver calculation.",
      "limits": [
        "Idealized wind spectrum and horizontal receiver; not observed sea state."
      ]
    },
    {
      "name": "Volume presentation",
      "kind": "illustrative",
      "description": "Compressed cutaway geometry, marine snow, beam spread and optional low-light visibility mapping.",
      "limits": [
        "Not calibrated radiance or a multiple-scattering tank simulation."
      ]
    }
  ],
  "sources": []
};
