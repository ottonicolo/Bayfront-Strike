from contextlib import contextmanager
import hashlib
import re
import shutil

ARCHIVE = 'PolyU-Battleground.zip'
CHECKSUMS = 'SHA256SUMS'


def digest(file):
    with file.open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()


def checksum(file):
    return (digest(file) + '  ' + ARCHIVE + '\n').encode('ascii')


def stage_pair(source, folder, destination, *, building=False):
    archive = destination / ARCHIVE
    sums = destination / CHECKSUMS
    for path in (archive, sums):
        if path.is_symlink() or path.exists() and not path.is_file():
            raise FileExistsError(path)
    if sums.exists() and not re.fullmatch(rb'[0-9a-f]{64}  PolyU-Battleground\.zip\r?\n?', sums.read_bytes()):
        raise FileExistsError(sums)
    expected = checksum(source)
    if archive.exists() and not building:
        current = checksum(archive)
        if current != expected and (not sums.exists() or sums.read_bytes().strip() != current.strip()):
            raise ValueError('Unrecognised local archive')
        if current == expected and sums.exists() and sums.read_bytes() == expected:
            return []
    staged = folder / ARCHIVE
    if source != staged:
        shutil.copyfile(source, staged)
    if checksum(staged) != expected:
        raise ValueError('Archive changed during staging')
    index = folder / CHECKSUMS
    index.write_bytes(expected)
    return [(staged, archive), (index, sums)]


@contextmanager
def replace_files(files, folder):
    pending = []
    try:
        for number, (source, target) in enumerate(files):
            if target.is_symlink():
                raise FileExistsError(target)
            previous = folder / ('previous-' + str(number))
            if target.exists():
                target.rename(previous)
            pending.append((source, target, previous))
            source.rename(target)
        yield
    except BaseException:
        for source, target, previous in reversed(pending):
            if target.exists() and not source.exists():
                target.rename(source)
            if previous.exists():
                previous.rename(target)
        raise
