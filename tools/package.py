#!/usr/bin/env python3
"""
Furina Mail — reproducible packaging.

    python3 -I tools/package.py            # builds dist/ for the version in skins/furina/meta.json
    python3 -I tools/package.py --check    # build twice and confirm identical bytes

Same sources → byte-identical ZIPs: files are taken from git (tracked plus new,
not ignored), sorted, stamped with one fixed time (SOURCE_DATE_EPOCH, else the
time of the last commit), and given fixed modes (dirs 755, files 644, *.sh 755).
File names are stored as UTF-8. Writes SHA256SUMS.txt next to the archives.
"""
import hashlib
import json
import os
import subprocess
import sys
import time
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
SKIN = "skins/furina/"


def git(*args):
    return subprocess.run(["git", "-C", ROOT, *args], check=True, capture_output=True, text=True).stdout


def sources():
    names = git("-c", "core.quotepath=off", "ls-files", "-co", "--exclude-standard", "-z").split("\0")
    return sorted(n for n in names if n and os.path.isfile(os.path.join(ROOT, n)) and not n.startswith("dist/"))


def stamp():
    epoch = os.environ.get("SOURCE_DATE_EPOCH") or git("log", "-1", "--format=%ct").strip()
    t = time.gmtime(int(epoch))
    return (max(t.tm_year, 1980), t.tm_mon, t.tm_mday, t.tm_hour, t.tm_min, t.tm_sec - t.tm_sec % 2)


def entry(name, when, is_dir=False, executable=False):
    info = zipfile.ZipInfo(name, date_time=when)
    info.create_system = 3                     # Unix, so the modes below are honoured
    mode = 0o40755 if is_dir else (0o100755 if executable else 0o100644)
    info.external_attr = (mode << 16) | (0x10 if is_dir else 0)
    info.compress_type = zipfile.ZIP_STORED if is_dir else zipfile.ZIP_DEFLATED
    info.flag_bits |= 0x800                    # names are UTF-8
    return info


def write_zip(path, files, when):
    """files: sorted list of (archive_name, bytes); directory entries are derived."""
    dirs = set()
    for name, _ in files:
        parts = name.split("/")[:-1]
        for i in range(1, len(parts) + 1):
            dirs.add("/".join(parts[:i]) + "/")
    items = [(d, None) for d in dirs] + list(files)
    items.sort(key=lambda x: x[0])
    with zipfile.ZipFile(path, "w", compresslevel=9) as z:
        for name, data in items:
            if data is None:
                z.writestr(entry(name, when, is_dir=True), b"")
            else:
                z.writestr(entry(name, when, executable=name.endswith(".sh") or (name.startswith("tools/") and name.endswith(".py"))), data)


def read(rel):
    with open(os.path.join(ROOT, rel), "rb") as f:
        return f.read()


def build(out_dir):
    with open(os.path.join(ROOT, SKIN, "meta.json"), encoding="utf-8") as f:
        version = json.load(f).get("version")
    if not version:
        sys.exit("skins/furina/meta.json has no \"version\"")
    when = stamp()
    files = sources()
    os.makedirs(out_dir, exist_ok=True)

    skin_name = f"furina-mail-skin-{version}.zip"
    skin_files = [("furina/" + n[len(SKIN):], read(n)) for n in files if n.startswith(SKIN)]
    write_zip(os.path.join(out_dir, skin_name), skin_files, when)

    full_name = f"furina-mail-{version}-full.zip"
    full_files = [(n, read(n)) for n in files]
    full_files.append(("dist/" + skin_name, read_abs(os.path.join(out_dir, skin_name))))
    full_files.sort(key=lambda x: x[0])
    write_zip(os.path.join(out_dir, full_name), full_files, when)

    sums = []
    for name in (skin_name, full_name):
        sums.append(f"{hashlib.sha256(read_abs(os.path.join(out_dir, name))).hexdigest()}  {name}")
    with open(os.path.join(out_dir, "SHA256SUMS.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(sums) + "\n")
    return version, sums, len(skin_files), len(full_files)


def read_abs(p):
    with open(p, "rb") as f:
        return f.read()


if __name__ == "__main__":
    version, sums, n_skin, n_full = build(DIST)
    print(f"Furina Mail {version}: skin {n_skin} files, full {n_full} files")
    print("\n".join(sums))
    if "--check" in sys.argv:
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            _, again, _, _ = build(tmp)
        print("reproducible: " + ("yes" if again == sums else "NO — outputs differ"))
        sys.exit(0 if again == sums else 1)
