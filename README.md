# morphlet.github.io

The website for [Morphlet](https://github.com/morphlet/morphlet), served at [morphlet.github.io](https://morphlet.github.io) by GitHub Pages from `main`. Plain static files, no build.

| Path | What it is |
| --- | --- |
| `index.html` | Landing page |
| `playground/` | Playground |
| `assets/` | Styles, page scripts, icon, social image |
| `lib/` | Copy of the released library, `src/` at the tag below |

## Preview

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

## Update after a library release

`lib/` holds Morphlet **v0.1.0**. For a new version:

```sh
V=0.2.0
for f in core.js element.js morphlet.css; do
  curl -fsSL "https://raw.githubusercontent.com/morphlet/morphlet/v$V/src/$f" -o "lib/$f"
done
```

Then update the version, gzipped size and test count in `index.html` and `playground/index.html`, and this README.
