
#!/usr/bin/env bash
set -euo pipefail

DATASET="${1:-bds}"
FUSEKI="${FUSEKI:-http://localhost:3030}"
GRAPH="${GRAPH:-default}"

echo "Posting ontology.ttl ..."
curl -sS -X POST   -H "Content-Type: text/turtle"   --data-binary @rdf/ontology.ttl   "$FUSEKI/$DATASET/data?graph=$GRAPH"

echo "Posting data.ttl ..."
curl -sS -X POST   -H "Content-Type: text/turtle"   --data-binary @rdf/data.ttl   "$FUSEKI/$DATASET/data?graph=$GRAPH"

echo "Done."
