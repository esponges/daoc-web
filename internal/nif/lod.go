package nif

import "math"

// Nearest is the child of a NiLODNode that is drawn up close: the one whose
// range starts nearest the camera. The exporters did not agree on an order --
// the Gates of Jordheim and most of the "-s" trees list the far level first --
// so the position in the child list says nothing.
//
// The ranges are the node's own before 10.1.0.0 and a NiRangeLODData's after.
// A screen-proportion block has no distances, and its first child is the
// largest on screen. A range whose start is NaN is passed over. With nothing
// to go by, the first child is taken. It reports false for a node with no
// children.
func (f *File) Nearest(l *LODNode) (int32, bool) {
	if len(l.Children) == 0 {
		return 0, false
	}
	ranges := l.Ranges
	if len(ranges) == 0 {
		if d, ok := f.Block(l.Data).(*LODNode); ok && f.TypeOf[l.Data] == "NiRangeLODData" {
			ranges = d.Ranges
		}
	}
	best, from := 0, float32(math.Inf(1))
	for i, r := range ranges {
		// NaN compares false, so it never wins.
		if i < len(l.Children) && r[0] < from {
			best, from = i, r[0]
		}
	}
	return l.Children[best], true
}
