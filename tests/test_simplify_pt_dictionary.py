import unittest

from scripts.simplify_pt_dictionary import simplify_definition


class SimplifyPortugueseDictionaryTests(unittest.TestCase):
    def test_simplifies_chinese_and_preserves_portuguese(self):
        source = "〜à família 懷念家人\n學習，閱讀；圖書館\nO coração é meu."
        self.assertEqual(simplify_definition(source), "〜à família 怀念家人\n学习，阅读；图书馆\nO coração é meu.")

    def test_cleans_export_spacing_without_joining_portuguese_words(self):
        source = " casa \r\n\n s.f. \r\n\n 房 間 \r\n\nO rés-do-chão\r\n 底 層"
        self.assertEqual(simplify_definition(source), "casa\ns.f.\n房间\nO rés-do-chão\n底层")

    def test_can_be_rerun_without_changing_simplified_content(self):
        source = "學習葡萄牙語\nOlá, ação, avó, avô, coração, à família."
        once = simplify_definition(source)
        self.assertEqual(simplify_definition(once), once)

    def test_contextual_variants_keep_the_distinction_between_zhe_and_zhu(self):
        self.assertEqual(simplify_definition("看著他，忍受著痛苦。著作與顯著，原著與土著。"), "看着他，忍受着痛苦。著作与显著，原著与土著。")

    def test_mixed_script_phrase_stabilizes(self):
        once = simplify_definition("只用於單數第三人稱")
        self.assertEqual(once, "只用于单数第三人称")
        self.assertEqual(simplify_definition(once), once)

    def test_verb_followed_by_authoring_noun_is_not_treated_as_aspect(self):
        self.assertEqual(simplify_definition("讀著作，看著名作家的書。"), "读著作，看著名作家的书。")


if __name__ == "__main__":
    unittest.main()
