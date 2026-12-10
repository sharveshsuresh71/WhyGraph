
import relate

db = relate.connect(":memory:")

try:
    db.execute("""
        CREATE
          (p:Person {id: 'p1', name: 'Alex'}),
          (d:Decision {id: 'd1', title: 'Choose PostgreSQL'})
    """)

    db.execute("""
        MATCH (p:Person {id: 'p1'}),
              (d:Decision {id: 'd1'})
        CREATE (p)-[:MADE_DECISION {
            confidence: 'Explicit'
        }]->(d)
    """)

    nodes = list(db.execute("""
        MATCH (n)
        RETURN
            labels(n) AS labels,
            properties(n) AS properties
    """))

    edges = list(db.execute("""
        MATCH (a)-[r]->(b)
        RETURN
            a.id AS source,
            type(r) AS relationship,
            b.id AS target,
            properties(r) AS properties
    """))

    print("NODE PROPERTIES:")
    for node in nodes:
        print(dict(node))

    print("\nRELATIONSHIP PROPERTIES:")
    for edge in edges:
        print(dict(edge))

    print("\nSUCCESS: Generic graph properties retrieved.")

finally:
    db.close()
