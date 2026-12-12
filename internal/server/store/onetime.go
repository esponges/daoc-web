package store

// One-time drops a character has been given (rules-loot): each is given once
// per character, so the record is kept with the character.
const oneTimeSchema = `
CREATE TABLE IF NOT EXISTS char_one_time_drop(
  char_id INTEGER NOT NULL REFERENCES character(id) ON DELETE CASCADE, item TEXT NOT NULL,
  PRIMARY KEY(char_id, item));
`

// HadOneTimeDrop says whether a character has been given a one-time drop.
func (t *Tx) HadOneTimeDrop(charID int64, item string) (bool, error) {
	var n int
	err := t.tx.QueryRow(`SELECT count(*) FROM char_one_time_drop WHERE char_id=? AND item=?`, charID, item).Scan(&n)
	return n > 0, err
}

// RecordOneTimeDrop notes that a character has been given a one-time drop.
func (t *Tx) RecordOneTimeDrop(charID int64, item string) error {
	_, err := t.tx.Exec(`INSERT OR IGNORE INTO char_one_time_drop(char_id,item) VALUES(?,?)`, charID, item)
	return err
}
