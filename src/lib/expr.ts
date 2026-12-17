// A small, safe parser for f(x) expressions from the tutor's `visual` blocks (no eval).
// Supports + - * / ^ (or **), parentheses, implicit multiplication (2x, 3(x+1), x sin(x)),
// functions sin cos tan asin acos atan sqrt abs ln log exp, constants pi e.

type Fn = (x: number) => number;

const FUNCS: Record<string, (v: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log10,
  exp: Math.exp,
};

type Tok = { t: "num"; v: number } | { t: "id"; v: string } | { t: "op"; v: string };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  const s = src.replace(/\*\*/g, "^").replace(/\s+/g, "");
  while (i < s.length) {
    const c = s[i];
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      out.push({ t: "num", v: parseFloat(s.slice(i, j)) });
      i = j;
    } else if (/[a-z]/i.test(c)) {
      let j = i;
      while (j < s.length && /[a-z]/i.test(s[j])) j++;
      const word = s.slice(i, j).toLowerCase();
      // Split "xsin" or "2xx" style runs into known names and single-letter x.
      let k = 0;
      while (k < word.length) {
        const name = Object.keys(FUNCS)
          .concat(["pi"])
          .sort((a, b) => b.length - a.length)
          .find((n) => word.startsWith(n, k));
        if (name) {
          out.push({ t: "id", v: name });
          k += name.length;
        } else {
          out.push({ t: "id", v: word[k] });
          k += 1;
        }
      }
      i = j;
    } else if ("+-*/^(),".includes(c)) {
      out.push({ t: "op", v: c });
      i++;
    } else {
      throw new Error(`ký tự không hỗ trợ: ${c}`);
    }
  }
  return out;
}

export function compile(src: string): Fn {
  if (src.length > 200) throw new Error("biểu thức quá dài");
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v: string) => peek()?.t === "op" && peek()!.v === v;
  const startsFactor = () => {
    const t = peek();
    return !!t && (t.t === "num" || t.t === "id" || (t.t === "op" && t.v === "("));
  };

  function expr(): Fn {
    let left = term();
    while (isOp("+") || isOp("-")) {
      const op = toks[p++].v;
      const a = left;
      const b = term();
      left = op === "+" ? (x) => a(x) + b(x) : (x) => a(x) - b(x);
    }
    return left;
  }
  function term(): Fn {
    let left = unary();
    for (;;) {
      if (isOp("*") || isOp("/")) {
        const op = toks[p++].v;
        const a = left;
        const b = unary();
        left = op === "*" ? (x) => a(x) * b(x) : (x) => a(x) / b(x);
      } else if (startsFactor()) {
        const a = left;
        const b = power();
        left = (x) => a(x) * b(x); // implicit multiplication
      } else return left;
    }
  }
  function unary(): Fn {
    if (isOp("-")) {
      p++;
      const a = unary();
      return (x) => -a(x);
    }
    if (isOp("+")) {
      p++;
      return unary();
    }
    return power();
  }
  function power(): Fn {
    const base = atom();
    if (isOp("^")) {
      p++;
      const exp = unary();
      return (x) => Math.pow(base(x), exp(x));
    }
    return base;
  }
  function atom(): Fn {
    const t = toks[p++];
    if (!t) throw new Error("biểu thức thiếu");
    if (t.t === "num") return () => t.v;
    if (t.t === "op" && t.v === "(") {
      const inner = expr();
      if (!isOp(")")) throw new Error("thiếu dấu )");
      p++;
      return inner;
    }
    if (t.t === "id") {
      if (t.v === "x") return (x) => x;
      if (t.v === "pi") return () => Math.PI;
      if (t.v === "e") return () => Math.E;
      const f = FUNCS[t.v];
      if (f) {
        const arg = isOp("(") ? atom() : power();
        return (x) => f(arg(x));
      }
    }
    throw new Error(`không hiểu: ${t.v}`);
  }

  const fn = expr();
  if (p !== toks.length) throw new Error("biểu thức không hợp lệ");
  return fn;
}
