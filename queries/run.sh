#!/bin/sh
# Runs every query in this folder with two SPARQL 1.1 engines (rdflib, Oxigraph) and compares their answers.
# Results (rdflib) go to results.txt. Needs uv; the engines are fetched into a throwaway environment.
set -e
cd "$(dirname "$0")"
exec uv run --no-project --quiet --with rdflib --with pyoxigraph python run.py
