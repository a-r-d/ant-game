from io import StringIO
import unittest

from plan_cues import CUES, plan

HEADER = "side,ant,route,scout,depart,arrive\n"


def shot(rows, at="patch", start=0, duration=60):
    source = StringIO(HEADER + "".join(rows))
    return list(plan(source, "West", "Guava", at, start, duration))


class CueTests(unittest.TestCase):
    def test_events_match_camera_and_trip(self):
        rows = [
            "East,1,Guava,0,0,4\n",
            "West,2,Home,0,0,8\n",
            "West,3,Guava,1,0,12\n",
            "West,4,Guava,0,1,20\n",
        ]
        (cut,) = shot(rows)
        (drop,) = shot(rows, at="nest")
        self.assertEqual(cut[:5], (10.5, "West", "Guava", 4, 1))
        self.assertEqual(drop[:5], (20, "West", "Guava", 4, 1))
        self.assertIn(cut[5], CUES["patch"])
        self.assertIn(drop[5], CUES["nest"])

    def test_window_includes_start_excludes_end(self):
        rows = ["West,4,Guava,0,0,20\n"]
        self.assertEqual(len(shot(rows, start=10, duration=1)), 1)
        self.assertEqual(shot(rows, duration=10), [])
        self.assertEqual(shot(rows, start=11), [])
        self.assertEqual(shot([], at="nest"), [])

    def test_dense_unsorted_traffic_stays_quiet(self):
        rows = [
            f"West,{t*100+i},Guava,0,{t},{t+6}\n" for t in range(60) for i in range(100)
        ]
        cues = shot(rows)
        self.assertEqual(cues, shot(reversed(rows)))
        self.assertGreater(len(cues), 1)
        self.assertLessEqual(len(cues), 10)
        self.assertTrue(all(-30 <= cue[-1] <= -24 for cue in cues))
        for a, b in zip(cues, cues[1:]):
            self.assertGreaterEqual(b[0] - a[0], 6)
            self.assertNotEqual(a[5], b[5])

    def test_invalid_input(self):
        for row in ("West,1,Guava,0,5,5\n", "West,2,?,1,0,12\n", "bad\n"):
            with self.assertRaisesRegex(ValueError, "line 2"):
                shot([row])
        with self.assertRaises(ValueError):
            shot([], duration=0)
