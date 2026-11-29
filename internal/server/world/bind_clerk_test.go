package world

import (
	"database/sql"
	"fmt"
	"testing"

	_ "modernc.org/sqlite"
)

// A zone with a Bindstone Clerk and no bind point of its own gets one at the
// clerk, of the clerk's realm; a zone with its own keeps only its own.
func TestClerkBind(t *testing.T) {
	db, err := sql.Open("sqlite", ":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	for _, s := range []string{
		`CREATE TABLE spawn(id INTEGER, zone INTEGER, x REAL, y REAL, z REAL, realm INTEGER, classtype TEXT)`,
		`INSERT INTO spawn VALUES(1, 120, 23311, 18824, 8792, 2, 'DOL.GS.RoyalTreasuryClerk')`,
		`INSERT INTO spawn VALUES(2, 100, 5000, 5000, 100, 2, 'DOL.GS.RoyalTreasuryClerk')`,
		`INSERT INTO spawn VALUES(3, 120, 100, 100, 0, 2, 'DOL.GS.GameMerchant')`,
	} {
		if _, err := db.Exec(s); err != nil {
			t.Fatal(err)
		}
	}
	q := func(query string, scan func(*sql.Rows) error) error {
		rows, err := db.Query(query)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			if err := scan(rows); err != nil {
				return err
			}
		}
		return rows.Err()
	}
	c := &Catalog{Binds: []Bind{{Zone: 100, X: 1, Y: 2, Z: 3, Radius: 500, Realm: 2}}}
	if err := c.clerkBinds(q); err != nil {
		t.Fatal(err)
	}
	got := fmt.Sprint(c.Binds)
	want := fmt.Sprint([]Bind{{Zone: 100, X: 1, Y: 2, Z: 3, Radius: 500, Realm: 2}, {Zone: 120, X: 23311, Y: 18824, Z: 8792, Radius: DefaultBindRadius, Realm: 2}})
	if got != want {
		t.Errorf("bind points %s, want %s", got, want)
	}
}
