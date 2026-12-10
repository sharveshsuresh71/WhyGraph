
import relate

db = relate.connect(":memory:")

try:
    # Create two connected knowledge records.
    db.execute(
        """
        CREATE
          (a:Person {id: $person_id, name: $person_name}),
          (b:Decision {id: $decision_id, title: $decision_title})
        """,
        {
            "person_id": "person-001",
            "person_name": "Alex",
            "decision_id": "decision-001",
            "decision_title": "Choose PostgreSQL",
        },
    )

    # Create a relationship between them.
    db.execute(
        """
        MATCH (p:Person {id: $person_id}),
              (d:Decision {id: $decision_id})
        CREATE (p)-[:MADE_DECISION {
            confidence: 'Explicit',
            extraction_method: 'manual'
        }]->(d)
        """,
        {
            "person_id": "person-001",
            "decision_id": "decision-001",
        },
    )

    # Read the graph nodes.
    nodes = list(db.execute(
        """
        MATCH (n)
        RETURN labels(n) AS labels, n.id AS id
        ORDER BY n.id
        """
    ))

    # Read actual graph relationships.
    edges = list(db.execute(
        """
        MATCH (a)-[r]->(b)
        RETURN
            a.id AS source,
            type(r) AS relationship,
            b.id AS target,
            r.confidence AS confidence
        """
    ))

    print("RELATE GRAPH TEST")
    print("=================")
    print("Nodes:", len(nodes))
    print("Relationships:", len(edges))

    for edge in edges:
        print(
            edge["source"],
            "--",
            edge["relationship"],
            "-->",
            edge["target"],
            "| Confidence:",
            edge["confidence"],
        )

    assert len(nodes) == 2
    assert len(edges) == 1

    print("\nSUCCESS: Relate graph creation and traversal work!")

finally:
    db.close()
