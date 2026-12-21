import { describe, expect, test } from "bun:test"

import { msg } from "../msg"
import { bold } from "../parts/bold"
import { code } from "../parts/code"
import { italic } from "../parts/italic"
import { link } from "../parts/link"
import { quote } from "../parts/quote"

import { mattermost } from "./mattermost"

const example = link("t", "https://x.org")

describe("bold text", () => {
  test("shares the markers with adjacent bold text and links", () => {
    expect(mattermost(msg`${bold("a ")}${bold(example)} b`)).toBe("**a [t](https://x.org)** b")
  })

  test("leaves outer spaces out of the markers", () => {
    expect(mattermost(msg`a${bold(" b ")}c${bold(" ")}d`)).toBe("a **b** c d")
  })

  test("has markers in every line", () => {
    expect(mattermost(bold("a\nb"))).toBe("**a**\n**b**")
  })

  test("makes an entity of a letter that would prevent the markers next to punctuation", () => {
    expect(mattermost(msg`${bold("a")}b`)).toBe("**a**b")
    expect(mattermost(msg`${bold("Done!")}Next`)).toBe("**Done!**&#78;ext")
    expect(mattermost(msg`${bold("Done!")}a_b`)).toBe("**Done!**&#97;&#95;b")
    expect(mattermost(msg`a${bold('"b"')}`)).toBe('&#97;**"b"**')
  })

  test("of dashes does not make a horizontal rule", () => {
    expect(mattermost(bold("-"))).toBe("**\\-**")
  })
})

describe("italic text", () => {
  test("uses underscores, which work next to bold markers", () => {
    expect(mattermost(msg`${bold("a")}${italic(" b ")}${italic(bold("c"))}`)).toBe(
      "**a** _b_ **_c_**",
    )
  })

  test("makes entities of the characters that would prevent the markers", () => {
    expect(mattermost(msg`a${italic("b")}c`)).toBe("&#97;_b_&#99;")
    expect(mattermost(msg`\\${italic("a")}» ❤️${italic("b")}]`)).toBe(
      "&#92;_a_&#187; ❤&#65039;_b_&#93;",
    )
  })

  test("uses asterisks for a mention or an emoji, which would include an underscore", () => {
    expect(mattermost(italic("by @alice"))).toBe("*by @alice*")
    expect(mattermost(msg`${bold("a")}${italic('"b" ~c')}`)).toBe('**a**&#8203;*&#34;b" ~c*')
    expect(mattermost(msg`:${italic("a")}:`)).toBe(":*a*:")
  })

  test("escapes the characters that would end it", () => {
    expect(mattermost(italic("a_ * b"))).toBe("_a&#95; &#42; b_")
    expect(mattermost(italic(link("t", "https://x.org/a_/")))).toBe("_[t](https://x.org/a%5F/)_")
  })
})

describe("code", () => {
  test("is not escaped", () => {
    expect(mattermost(code("*a* \\_ <b>"))).toBe("`*a* \\_ <b>`")
  })

  test("is enclosed in more backticks than it contains", () => {
    expect(mattermost(code("a`b"))).toBe("``a`b``")
    expect(mattermost(code("``"))).toBe("``` `` ```")
  })

  test("interrupts bold and italic text", () => {
    expect(mattermost(bold(msg`Run ${code("a**b")} now`))).toBe("**Run** `a**b` **now**")
    expect(mattermost(italic(msg`a${code("b")}`))).toBe("_a_&#8203;`b`")
  })

  test("is separated from the text before it when both would make an email address", () => {
    expect(mattermost(msg`a=${code("b@x.org")}`)).toBe("a=&#8203;`b@x.org`")
  })
})

describe("links", () => {
  test("encode the characters that would break the URL", () => {
    expect(mattermost(link("t", "https://x.org/a b(c)d)*"))).toBe(
      "[t](https://x.org/a%20b%28c%29d%29%2A)",
    )
    expect(mattermost(link("t", "https://x.org/?a=1&copy;=2"))).toBe(
      "[t](https://x.org/?a=1&amp;copy;=2)",
    )
  })

  test("escape the text", () => {
    expect(mattermost(link("[Safari] Blank login page", "https://x.org"))).toBe(
      "[\\[Safari\\] Blank login page](https://x.org)",
    )
  })

  test("do not define a reference, which would hide them", () => {
    expect(mattermost(link("[Bug]:#5", "https://x.org"))).toBe("[\\[Bug\\]&#58;#5](https://x.org)")
  })

  test("do not become images after an exclamation mark", () => {
    expect(mattermost(msg`Hooray!${example}`)).toBe("Hooray\\![t](https://x.org)")
  })

  test("do not make an emoticon of a colon and a bracket", () => {
    expect(mattermost(msg`(a):${link("(b):", "https://x.org")}`)).toBe(
      "(a)&#58;[(b)&#58;](https://x.org)",
    )
  })

  test("accept well-known schemes and absolute paths", () => {
    expect(mattermost(link("t", "FTP://x.org"))).toBe("[t](FTP://x.org)")
    expect(mattermost(link("t", "/team/channels/town-square"))).toBe(
      "[t](/team/channels/town-square)",
    )
  })

  test("accept any scheme in a trusted URL", () => {
    expect(mattermost(link("t", "slack://channel", { trustedUrl: true }))).toBe(
      "[t](slack://channel)",
    )
  })

  test("do not accept a trusted URL that the web application would drop", () => {
    expect(mattermost(link("t", "data:,a", { trustedUrl: true }))).toBe("t (data:,a)")
  })

  test.each([
    ["slack://channel", "t (slack://channel)"],
    // Mattermost would take the first part of the path for a host.
    ["issues/7", "t (issues/7)"],
    ["//x.org", "t (//x.org)"],
    ["https://", "t (https://)"],
    ["https:", "t (https:)"],
    // Browsers would take it for a path on the server of Mattermost.
    ["https:x.org", "t (https:x.org)"],
    // The mobile applications would encode the brackets.
    ["https://[::1]:80", "t (https&#58;//\\[::1\\]:80)"],
    ["javascript:alert(1)", "t (javascript:alert(1))"],
    ["\u00a0javascript:a", "t (javascript:a)"],
    // An encoded backslash would make `y.org` the host.
    ["https://x.org\\@y.org", "t ([https://x.org](https://x.org)\\\\@y.org)"],
    ["java\nscript:a", "t (java%0Ascript:a)"],
  ])("show %j as text", (url, expected) => {
    expect(mattermost(link("t", url))).toBe(expected)
  })
})

describe("quotes", () => {
  test("mark every line and separate the text after them", () => {
    expect(mattermost(msg`Opened.${quote(msg`${bold("a")}\n\nb`)}Bye.`)).toBe(
      "Opened.\n> **a**\n> \n> b\n\nBye.",
    )
  })
})

describe("text", () => {
  test("keeps ordinary punctuation as it is", () => {
    const text = "Done (v1.2) - +10 points! #tag, 5 < 6 & 7, $5, ~5, C:\\dir, snake_case"

    expect(mattermost(msg`${text}`)).toBe(text)
  })

  test("escapes markup", () => {
    expect(mattermost(msg`*a* _b_ ~~c~~ ${"`d`"} [e](f) g|h \\*`)).toBe(
      "\\*a\\* \\_b\\_ \\~\\~c\\~\\~ \\`d\\` \\[e\\](f) g\\|h \\\\\\*",
    )
    expect(mattermost(msg`_привет_мир_`)).toBe("\\_привет\\_мир\\_")
  })

  test("escapes HTML and entities", () => {
    expect(mattermost(msg`<b> &copy; a & b`)).toBe("&lt;b> &amp;copy; a & b")
  })

  test("escapes dollar signs that would enclose a formula", () => {
    expect(mattermost(msg`$a ${bold("b$")}`)).toBe("&#36;a **b&#36;**")
  })

  test.each([
    ["1. a", "1\\. a"],
    ["1) a", "1\\) a"],
    ["- a", "\\- a"],
    ["+ a", "\\+ a"],
    ["# a", "\\# a"],
    ["> a", "\\> a"],
    ["  - a", "  \\- a"],
    ["a\n---", "a\n\\---"],
    ["a\n===", "a\n&#61;=="],
    ["a\n:-", "a\n&#58;-"],
    ["a\n-:", "a\n&#45;:"],
    ["    a", "&nbsp;   a"],
    ["\ta", "&nbsp;a"],
    ["\u00a0\u00a0\u00a0\u00a0a", "&nbsp;\u00a0\u00a0\u00a0a"],
  ])("escapes the start of the line in %j", (text, expected) => {
    expect(mattermost(msg`${text}`)).toBe(expected)
  })

  test("escapes the start of a line composed of several parts", () => {
    expect(mattermost(msg`${"1"}. a`)).toBe("1\\. a")
    expect(mattermost(msg`-${bold(" a")}`)).toBe("\\- **a**")
    expect(mattermost(msg`a${quote("- b")}`)).toBe("a\n> \\- b")
  })

  test("does not escape the start of a line after formatting", () => {
    expect(mattermost(msg`${bold("1")}. a`)).toBe("**1**. a")
  })

  test("replaces the newline symbol, which Mattermost turns into a line break", () => {
    expect(mattermost(msg`a\u2424# b ${code("c\u2424# d")}`)).toBe("a\u240a# b `c\u240a# d`")
    expect(mattermost(link("t", "https://x.org/\u2424"))).toBe("[t](https://x.org/%E2%90%A4)")
  })

  test("replaces the object character, which the mobile applications remove", () => {
    expect(mattermost(msg`#\uFFFC a ${code("b\uFFFC")}`)).toBe("#&#65532; a `b\uFFFD`")
    expect(mattermost(link("t", "https://x.org/1\uFFFC2"))).toBe("[t](https://x.org/1%EF%BF%BC2)")
  })

  test("drops lines of spaces", () => {
    expect(mattermost(msg`a\n     \nb`)).toBe("a\n\nb")
  })
})

describe("URLs in text", () => {
  test("stay as they are", () => {
    expect(mattermost(msg`See https://x.org/a_b?c=1&d=2, please.`)).toBe(
      "See https://x.org/a_b?c=1&d=2, please.",
    )
  })

  test("become links when they contain markup or touch it", () => {
    expect(mattermost(msg`See https://x.org/_a_.`)).toBe(
      "See [https://x.org/\\_a\\_](https://x.org/_a_).",
    )
    expect(mattermost(msg`https://x.org/a* b`)).toBe("[https://x.org/a\\*](https://x.org/a%2A) b")
    expect(mattermost(msg`!https://x.org/a${bold("b")}`)).toBe(
      "\\![https://x.org/a](https://x.org/a)**b**",
    )
  })

  test("include brackets that are closed in them", () => {
    expect(mattermost(msg`(see https://x.org/a_(b))`)).toBe(
      "(see [https://x.org/a\\_(b)](https://x.org/a_%28b%29))",
    )
    expect(mattermost(msg`https://x.org/?a[]=b`)).toBe(
      "[https://x.org/?a\\[\\]=b](https://x.org/?a[]=b)",
    )
  })

  test("include all characters at the end except punctuation", () => {
    expect(mattermost(msg`https://x.org/_C++, b`)).toBe(
      "[https://x.org/\\_C++](https://x.org/_C++), b",
    )
    expect(mattermost(msg`https://x.org/_cafe\u0301. https://x.org/_💡!`)).toBe(
      "[https://x.org/\\_cafe\u0301](https://x.org/_cafe\u0301). [https://x.org/\\_💡](https://x.org/_💡)!",
    )
  })

  test("end before the punctuation of Chinese and Japanese", () => {
    expect(mattermost(msg`https://x.org/_a。次へ`)).toBe(
      "[https://x.org/\\_a](https://x.org/_a)。次へ",
    )
  })
})

describe("other addresses in text", () => {
  test("stay as they are", () => {
    const text = "slack://a, www.x.org, x.org/a, a@x.org, https://x.org:bad"

    expect(mattermost(msg`${text}`)).toBe(text)
  })

  test("in quotation marks do not become email addresses, which would include markup", () => {
    expect(mattermost(msg`"${code('a"@x.org')}`)).toBe('&#34;&#8203;`a"@x.org`')
  })

  test("do not become links when they contain markup or touch it", () => {
    expect(mattermost(msg`slack://_a_ www.x.org/_a_ x.org/_a_`)).toBe(
      "slack&#58;//\\_a\\_ www&#46;x&#46;org/\\_a\\_ x&#46;org/\\_a\\_",
    )
    expect(mattermost(msg`https://x.org:bad${example}`)).toBe(
      "https&#58;//x.org&#58;bad[t](https://x.org)",
    )
    expect(mattermost(msg`a${bold("b@x.org")}`)).toBe("a**b&#64;x.org**")
    expect(mattermost(msg`${bold("a")}@x.org ${bold("b")}@alice`)).toBe(
      "**a**&#64;x.org **b**@alice",
    )
  })
})
