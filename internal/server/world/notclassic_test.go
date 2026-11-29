package world

import (
	"strings"
	"testing"

	"daocweb/internal/importer"
)

func TestNotClassicKinds(t *testing.T) {
	for _, c := range []string{"DOL.GS.Scripts.LiveTeleporter", "DOL.GS.Scripts.OFTeleporter", "DOL.GS.Scripts.OFAssistant", "DOL.GS.GameHastener",
		"DOL.GS.Keeps.FrontierHastener", "DOL.GS.AccountVaultKeeper", "DOL.GS.MarketExplorer", "DOL.GS.GameSapphireSealsMerchant",
		"DOL.GS.GameEmeraldSealsMerchant", "DOL.GS.GameDiamondSealsMerchant", "DOL.GS.GameBountyMerchant"} {
		if npcKind(c) != KindNotClassic {
			t.Errorf("npcKind(%q) = %q, want notclassic", c, npcKind(c))
		}
		if nc, _ := importer.NotClassicOf(c); nc.Reason == "" || nc.Source == "" {
			t.Errorf("%s has no reason or source", c)
		}
	}
	for _, c := range []string{"DOL.GS.GameVaultKeeper", "DOL.GS.Blacksmith", "DOL.GS.Enchanter", "DOL.GS.GameStableMaster"} {
		if npcKind(c) == KindNotClassic {
			t.Errorf("%s is wrongly marked not classic", c)
		}
	}
}

// A teleporter answers with a line and does not move the player; a guard is
// refused with a short line, not silence.
func TestNotClassicAnswersAndGuardRefuses(t *testing.T) {
	r := newRig(t,
		Spawn{ID: 700, Name: "Teleporter", Model: 56, X: 30000, Y: 30000, Z: 5000, Level: 10, Size: 50, Speed: 191, Realm: 2, ClassType: "DOL.GS.Scripts.LiveTeleporter"},
		Spawn{ID: 701, Name: "Guard", Model: 56, X: 30050, Y: 30000, Z: 5000, Level: 10, Size: 50, Speed: 191, Realm: 2, ClassType: "DOL.GS.GameGuard"})
	p := r.player("Alice", 5, 30080, 30000, false)
	x, y := p.Body.X, p.Body.Y
	r.z.Interact(p, 700)
	types, raws := sent(p)
	said := false
	for i, ty := range types {
		said = said || ty == "chatmsg" && strings.Contains(string(raws[i]), "not part of this world")
	}
	if !said || p.Body.X != x || p.Body.Y != y {
		t.Errorf("teleporter answer %v, moved %v,%v -> %v,%v; want the line and no move", said, x, y, p.Body.X, p.Body.Y)
	}
	r.z.Interact(p, 701)
	if lastErr(t, p) == "" {
		t.Error("a guard's interaction was met with silence")
	}
}

// A plain merchant that sells a later server's stock list answers with the
// not-classic line and its reason, and opens no shop; one with an ordinary
// list still opens its shop.
func TestNotClassicStockList(t *testing.T) {
	r := newRig(t,
		Spawn{ID: 710, Name: "Midgard Weapons", Model: 56, X: 30000, Y: 30000, Z: 5000, Level: 10, Size: 50, Speed: 191, Realm: 2, ClassType: "DOL.GS.GameMerchant", ItemsList: "OrbsMidgardWeapons"},
		Spawn{ID: 711, Name: "Shopkeeper", Model: 56, X: 30050, Y: 30000, Z: 5000, Level: 10, Size: 50, Speed: 191, Realm: 2, ClassType: "DOL.GS.GameMerchant", ItemsList: "L1"})
	if k := r.z.byID[710].Kind; k != KindNotClassic {
		t.Fatalf("the orb shop is a %q, want notclassic", k)
	}
	p := r.player("Alice", 5, 30080, 30000, false)
	r.z.Interact(p, 710)
	types, raws := sent(p)
	said, shop := false, false
	for i, ty := range types {
		said = said || ty == "chatmsg" && strings.Contains(string(raws[i]), "not part of this world") && strings.Contains(string(raws[i]), "orb shop")
		shop = shop || ty == "shop"
	}
	if !said || shop {
		t.Errorf("orb shop: the line with its reason %v, a shop opened %v; want the line and no shop", said, shop)
	}
	for _, list := range []string{"OrbsMidgardArmor", "OrbsMidgardMagical", "OrbsRespec", "WorldMidgardMerchant", "launch_rewards_merchant"} {
		if nc, ok := importer.NotClassicStock[list]; !ok || nc.Reason == "" || nc.Source == "" {
			t.Errorf("%s is not on the not-classic stock list with a reason and source", list)
		}
	}
	if r.z.byID[711].Kind != KindMerchant {
		t.Errorf("an ordinary merchant is a %q", r.z.byID[711].Kind)
	}
}
