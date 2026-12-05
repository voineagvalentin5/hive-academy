export const DATA = {
  "parts": {
    "membrane": {
      "name": "Plasma membrane",
      "role": "Selectively separates the cell from its surroundings; phospholipid bilayer with embedded proteins.",
      "detail": "Small nonpolar molecules may cross directly; many solutes require transport proteins. Membrane thickness is exaggerated.",
      "color": "#7bcfc7"
    },
    "wall": {
      "name": "Cell wall",
      "role": "Provides shape and mechanical support outside the plasma membrane.",
      "detail": "Plant walls contain cellulose; the representative Gram-positive bacterial wall contains peptidoglycan. They are chemically distinct.",
      "color": "#79a76a"
    },
    "nucleus": {
      "name": "Nucleus",
      "role": "Encloses most eukaryotic genetic material and is the site of transcription.",
      "detail": "Nuclear pores regulate molecular traffic; the nucleolus participates in ribosome assembly.",
      "color": "#b995ed"
    },
    "nucleoid": {
      "name": "Nucleoid",
      "role": "Region containing the bacterial chromosome; not surrounded by a nuclear membrane.",
      "detail": "The coiled DNA path is an illustrative representation, not a measured chromosome conformation.",
      "color": "#b995ed"
    },
    "mitochondria": {
      "name": "Mitochondria",
      "role": "Carry out aerobic energy metabolism, including oxidative phosphorylation.",
      "detail": "Inner membrane folds (cristae) provide surface area. ATP production involves many pathways; not a simple energy factory.",
      "color": "#e49b65"
    },
    "er": {
      "name": "Endoplasmic reticulum",
      "role": "Membrane network involved in protein and lipid synthesis.",
      "detail": "Rough ER carries ribosomes; smooth ER lacks attached ribosomes and has different functions.",
      "color": "#5eafd6"
    },
    "golgi": {
      "name": "Golgi apparatus",
      "role": "Modifies and sorts proteins and lipids through stacked membrane compartments.",
      "detail": "Flattened cisternae are shown as curved stacks; vesicle trafficking is not simulated.",
      "color": "#ddb06c"
    },
    "ribosomes": {
      "name": "Ribosomes",
      "role": "Translate messenger RNA into polypeptides.",
      "detail": "Present in both prokaryotic and eukaryotic cells. The displayed dots are symbolic and oversized.",
      "color": "#e9d8a1"
    },
    "chloroplasts": {
      "name": "Chloroplasts",
      "role": "Capture light energy for photosynthesis in photosynthetic plant cells.",
      "detail": "Internal thylakoid membranes form stacks called grana. Not every plant cell contains chloroplasts.",
      "color": "#61be83"
    },
    "vacuole": {
      "name": "Central vacuole",
      "role": "Stores dissolved substances and helps maintain turgor in many mature plant cells.",
      "detail": "The tonoplast surrounds the vacuole; geometry is schematic.",
      "color": "#75cddf"
    },
    "cytoplasm": {
      "name": "Cytoplasm",
      "role": "Cell interior outside the eukaryotic nucleus, including cytosol and structures.",
      "detail": "Crowded biochemical environment; transparency is an artistic choice.",
      "color": "#5a9eaf"
    },
    "lysosome": {
      "name": "Lysosome",
      "role": "Degrades and recycles cellular material in many animal cells.",
      "detail": "Acidic compartment with hydrolytic enzymes; analogous degradative functions exist in other compartments.",
      "color": "#f1a1b5"
    },
    "flagellum": {
      "name": "Flagellum",
      "role": "A rotating bacterial appendage that can enable swimming.",
      "detail": "Present in some species, not all bacteria. Not the same structure as eukaryotic flagella.",
      "color": "#d7c6a6"
    }
  },
  "cells": {
    "animal": {
      "name": "Representative animal cell",
      "size": "Typically tens of µm (varies greatly)",
      "parts": [
        "membrane",
        "cytoplasm",
        "nucleus",
        "mitochondria",
        "er",
        "golgi",
        "ribosomes",
        "lysosome"
      ]
    },
    "plant": {
      "name": "Photosynthetic plant cell",
      "size": "Typically tens of µm (varies greatly)",
      "parts": [
        "wall",
        "membrane",
        "cytoplasm",
        "nucleus",
        "mitochondria",
        "er",
        "golgi",
        "ribosomes",
        "chloroplasts",
        "vacuole"
      ]
    },
    "bacterium": {
      "name": "Representative Gram-positive rod",
      "size": "Often a few µm (varies by species)",
      "parts": [
        "wall",
        "membrane",
        "cytoplasm",
        "nucleoid",
        "ribosomes",
        "flagellum"
      ]
    }
  }
};
