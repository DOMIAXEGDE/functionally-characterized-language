#!/usr/bin/env python3
"""BIGINT-WAV v1: canonical, reversible integer-to-audio encoding.

Python 3.10+; standard library only; one file; no installation or network needed.

EXECUTION PROTOCOL
    python bigint_wav.py ui
    python bigint_wav.py --ui
    python bigint_wav.py
    python bigint_wav.py encode 713 -o integer_713.wav
    python bigint_wav.py encode -713 -o negative.wav
    python bigint_wav.py encode 0xDEADBEEF -o hex.wav
    python bigint_wav.py encode --input-file integer.txt -o huge.wav
    python bigint_wav.py plan --input-file integer.txt
    python bigint_wav.py decode integer_713.wav
    python bigint_wav.py decode huge.wav -o recovered.txt
    python bigint_wav.py decode huge.wav --base 16
    python bigint_wav.py verify integer_713.wav
    python bigint_wav.py self-test
    python bigint_wav.py self-test --ui
    python bigint_wav.py specification

Use --input-file - for stdin. For a negative prefixed literal, put the number
after '--': encode -o negative_hex.wav -- -0xFF. An existing output requires
--force. 'plan' estimates output without writing any audio. --max-bytes on
'encode' imposes an optional output-size limit, including the WAV header.

GRAPHICAL OPERATING SURFACE
Run 'ui', '--ui', or run without arguments to open the desktop window. Python's
optional Tkinter/Tcl-Tk installation is required only for the UI; all CLI
commands remain usable without it. Check availability with 'python -m tkinter'.
The Encode tab supports typed integers or UTF-8 files, size/duration estimates,
an optional byte limit, and an output picker. The Decode / verify tab supports
WAV selection, output bases 2/8/10/16, verification, and saving recovered text.
Windows offers Play/Stop through winsound. Other platforms can use any WAV
player. Encoding and decoding run in a worker thread; Tk widgets are accessed
only by the main thread through queued events. Cancel is cooperative at block
boundaries and during decimal conversion; a filesystem operation already in
progress must return before cancellation completes. Closing the window waits
for the worker and output cleanup. A final publication already completed is
reported as success. The encoding protocol and generated PCM bytes are unchanged.
Large results are previewed at bounded length; Save integer retains all digits.
The UI's Replace existing files checkbox provides explicit overwrite control.
Embedding entry point: launch_ui(); widgets/controller: BigIntWavUI(root).

MATHEMATICAL DEFINITION
For n in Z, define u(n) = 2*n if n >= 0, otherwise -2*n-1. Encode the ordinary
binary expansion of m = u(n)+1, most significant bit first, without leading
zeros. Each bit becomes one fixed-length PCM symbol. No hash, modulus,
floating-point conversion, seed, random number, timestamp, external service,
integer-in-metadata shortcut, or finite integer lookup table is used.

    bit 0: 500 Hz integer triangle wave, 80 ms tone + 20 ms silence
    bit 1: 1000 Hz integer triangle wave, 80 ms tone + 20 ms silence

PCM: mono, signed little-endian 16-bit, 48000 samples/second; peak 8192.
Each tone has a 240-sample linear attack and release. Leading/trailing guards
are each 4800 silent samples (100 ms). Let P=96 for bit 0 and P=48 for bit 1,
q=P/4, r=t mod P, for 0 <= t < 3840. Define

    h(r) = r          for 0 <= r < q
           2*q-r      for q <= r < 3*q
           r-P        for 3*q <= r < P
    e(t) = min(t, 3839-t, 240)
    sample(t) = sign(h(r)) * floor(abs(h(r))*8192*e(t)/(q*240)).

Append 960 zero samples to each tone. All calculations are integer-only.
For B = bit_length(u(n)+1), frames = 4800*(B+2), PCM bytes = 9600*(B+2),
duration = (B+2)/10 seconds. The same numeric value always produces the same
file bytes with this version, independently of decimal/hex spelling or path.

INJECTIVITY PROOF
1. u is a bijection from Z to the nonnegative integers; adding 1 is injective.
2. Canonical positive binary representations are unique.
3. Distinct bit counts give distinct sample counts. For equal bit counts,
   the first differing bit occupies the same sample interval in both files.
4. The two symbols differ: sample 252 is -4096 for 0 and +8192 for 1.
Consequently distinct integers produce distinct PCM waveforms, not merely
different headers. Decoding the samples recovers m, then u=m-1, then
    n = u//2 if u is even; otherwise n = -(u//2)-1.

SCOPE AND LIMITS
The mapping is canonical under this explicit protocol; no mathematically
intrinsic, convention-free sound of an integer exists. Frequencies and timing
are documented engineering choices. Distinct waveforms need not be perceived
as distinct by every listener, speaker, or lossy playback system.

Every finite integer has a finite abstract encoding. A physical file is limited
by RAM, disk space, runtime, and container length fields. Standard RIFF/WAVE is
used when its 32-bit size fields suffice; RF64/WAVE is selected automatically
otherwise. RF64 still has finite 64-bit size fields, and some players do not
support it. The program rejects unrepresentable file lengths before writing.
Keeping a fixed maximum duration for all integers would make injectivity
impossible at finite sample rate and bit depth.

Decimal input/output uses 9-digit chunks, avoiding CPython's whole-number
decimal string conversion limit without changing global interpreter settings.
Very long decimal conversion can be expensive; hexadecimal is preferable for
very large values. WAV writing/reading streams bounded audio blocks; the
integer, input text, and packed binary representation still require O(B) memory.
PCM processing is O(B). Decimal conversion may take superlinear time.

Decoding is exact and deliberately accepts only this protocol's canonical
files. Resampling, normalization, trimming, metadata insertion, lossy encoding,
or microphone recordings are not supported. 'verify' confirms protocol
validity, not authenticity: replacing one whole valid symbol can encode a
different valid integer. No claim of error correction or cryptographic
integrity is made. Numeric spellings such as +0007 and 0x7 denote the same
integer and therefore intentionally generate identical files; -0 equals 0.

Output is built in a temporary sibling file and published after completion.
Existing outputs are preserved unless --force is supplied. POSIX publication
without --force uses an atomic hard link; that filesystem must support links.
Windows publication without --force uses non-replacing os.rename. --force uses
os.replace. Handled failures remove temporary files; a process kill can leave
a temporary file. No files outside the requested output location are modified.

FORMAT REFERENCES
    https://tech.ebu.ch/docs/tech/tech3306v1_0.pdf (RF64 ds64 layout)
    https://docs.python.org/3/library/stdtypes.html
        (integer string conversion length limitation)
"""

from __future__ import annotations

import argparse
import contextlib
import functools
import io
import json
import os
from pathlib import Path
import re
import struct
import sys
import tempfile
from typing import BinaryIO, Callable, Iterator

VERSION = "1.1.0"
SAMPLE_RATE = 48_000
SAMPLE_BYTES = 2
AMPLITUDE = 8192
FADE_FRAMES = 240
TONE_FRAMES = 3840
GAP_FRAMES = 960
SYMBOL_FRAMES = TONE_FRAMES + GAP_FRAMES
SYMBOL_BYTES = SYMBOL_FRAMES * SAMPLE_BYTES
GUARD_FRAMES = 4800
GUARD = bytes(GUARD_FRAMES * SAMPLE_BYTES)
UINT32_MAX = (1 << 32) - 1
UINT64_MAX = (1 << 64) - 1
BLOCK_SYMBOLS = 64
FMT_CHUNK = struct.pack(
    "<4sIHHIIHH", b"fmt ", 16, 1, 1, SAMPLE_RATE,
    SAMPLE_RATE * SAMPLE_BYTES, SAMPLE_BYTES, 16,
)


class CodecError(ValueError):
    """Invalid input, noncanonical audio, or unrepresentable output."""


class ConversionCancelled(Exception):
    """Cooperative cancellation; incomplete outputs are never published."""


def check_cancelled(cancelled: Callable[[], bool] | None) -> None:
    if cancelled is not None and cancelled():
        raise ConversionCancelled("Operation cancelled.")


def parse_integer(text: str, *, cancelled: Callable[[], bool] | None = None) -> int:
    """Parse signed ASCII decimal/0x/0o/0b; optional underscores between digits."""
    check_cancelled(cancelled)
    value_text = text.strip()
    sign = 1
    if value_text.startswith(("+", "-")):
        if value_text[0] == "-":
            sign = -1
        value_text = value_text[1:]
    base, digits = 10, "0-9"
    prefix = value_text[:2].lower()
    if prefix in ("0x", "0o", "0b"):
        base, digits = {"0x": (16, "0-9a-fA-F"), "0o": (8, "0-7"),
                        "0b": (2, "01")}[prefix]
        value_text = value_text[2:]
    if not re.fullmatch(rf"[{digits}]+(?:_[{digits}]+)*", value_text):
        raise CodecError("Expected one signed decimal, 0x hexadecimal, 0o octal, "
                         "or 0b binary integer; no expressions or fractions.")
    value_text = value_text.replace("_", "")
    if base != 10:
        return sign * int(value_text, base)
    value = 0
    # Only convert short chunks through int(); the global digit limit stays intact.
    for offset in range(0, len(value_text), 9):
        if offset % 9216 == 0:
            check_cancelled(cancelled)
        chunk = value_text[offset:offset + 9]
        value = value * (10 ** len(chunk)) + int(chunk)
    return sign * value


def format_integer(value: int, base: int = 10, *,
                   cancelled: Callable[[], bool] | None = None) -> str:
    """Format arbitrarily long values without whole-number decimal conversion."""
    check_cancelled(cancelled)
    if base in (2, 8, 16):
        return {2: bin, 8: oct, 16: hex}[base](value)
    if base != 10:
        raise CodecError("Output base must be 2, 8, 10, or 16.")
    if value == 0:
        return "0"
    sign = "-" if value < 0 else ""
    magnitude = abs(value)
    chunks = []
    while magnitude:
        if len(chunks) % 1024 == 0:
            check_cancelled(cancelled)
        magnitude, remainder = divmod(magnitude, 1_000_000_000)
        chunks.append(remainder)
    return sign + str(chunks[-1]) + "".join(f"{c:09d}" for c in reversed(chunks[:-1]))


def integer_code(value: int) -> int:
    """Bijection Z -> positive integers; do not silently coerce floats or bools."""
    if type(value) is not int:
        raise TypeError("value must be a Python int")
    return (2 * value if value >= 0 else -2 * value - 1) + 1


def code_integer(code: int) -> int:
    if type(code) is not int or code < 1:
        raise CodecError("Encoded integer must be positive.")
    unsigned = code - 1
    return unsigned // 2 if unsigned % 2 == 0 else -(unsigned // 2) - 1


def code_bits(code: int) -> Iterator[int]:
    """MSB-first iteration using packed bytes rather than repeated BigInt shifts."""
    width = code.bit_length()
    packed = code.to_bytes((width + 7) // 8, "big")
    for index, byte in enumerate(packed):
        top = (width - 1) % 8 if index == 0 else 7
        for shift in range(top, -1, -1):
            yield (byte >> shift) & 1


@functools.lru_cache(maxsize=2)
def symbol(bit: int) -> bytes:
    """Return the normative 4800-frame symbol using integer-only synthesis."""
    if bit not in (0, 1):
        raise CodecError("A binary symbol must be 0 or 1.")
    period = 96 if bit == 0 else 48
    quarter = period // 4
    samples = []
    for tick in range(TONE_FRAMES):
        phase = tick % period
        if phase < quarter:
            height = phase
        elif phase < 3 * quarter:
            height = 2 * quarter - phase
        else:
            height = phase - period
        envelope = min(tick, TONE_FRAMES - 1 - tick, FADE_FRAMES)
        magnitude = abs(height) * AMPLITUDE * envelope // (quarter * FADE_FRAMES)
        samples.append(-magnitude if height < 0 else magnitude)
    return struct.pack(f"<{TONE_FRAMES}h", *samples) + bytes(GAP_FRAMES * SAMPLE_BYTES)


def wav_header(data_bytes: int) -> bytes:
    """Construct the sole canonical RIFF or RF64 header for a PCM byte count."""
    if data_bytes < 0 or data_bytes % SAMPLE_BYTES:
        raise CodecError("PCM byte count must be a nonnegative multiple of 2.")
    if data_bytes + 36 <= UINT32_MAX:
        return (struct.pack("<4sI4s", b"RIFF", data_bytes + 36, b"WAVE")
                + FMT_CHUNK + struct.pack("<4sI", b"data", data_bytes))
    if data_bytes + 72 > UINT64_MAX:
        raise CodecError("Output exceeds RF64's 64-bit length fields.")
    return (struct.pack("<4sI4s", b"RF64", UINT32_MAX, b"WAVE")
            + struct.pack("<4sIQQQI", b"ds64", 28, data_bytes + 72,
                          data_bytes, data_bytes // SAMPLE_BYTES, 0)
            + FMT_CHUNK + struct.pack("<4sI", b"data", UINT32_MAX))


def layout(bit_count: int) -> dict:
    if bit_count < 1:
        raise CodecError("An encoding must contain at least one binary symbol.")
    frames = 2 * GUARD_FRAMES + bit_count * SYMBOL_FRAMES
    data_bytes = frames * SAMPLE_BYTES
    header = wav_header(data_bytes)
    seconds, tenths = divmod(bit_count + 2, 10)
    return {
        "protocol": "BIGINT-WAV-v1", "container": header[:4].decode("ascii"),
        "sample_rate": SAMPLE_RATE, "channels": 1, "bits_per_sample": 16,
        "encoded_bits": bit_count, "sample_frames": frames,
        "duration_seconds": f"{seconds}.{tenths}", "pcm_bytes": data_bytes,
        "header_bytes": len(header), "file_bytes": len(header) + data_bytes,
    }


def plan_integer(value: int) -> dict:
    return layout(integer_code(value).bit_length())


@contextlib.contextmanager
def output_file(destination: Path, force: bool = False, *,
                cancelled: Callable[[], bool] | None = None) -> Iterator[BinaryIO]:
    """Complete temporary output, then publish; never truncate an existing file."""
    check_cancelled(cancelled)
    destination = Path(destination).absolute()
    if not destination.parent.is_dir():
        raise CodecError("The output directory does not exist.")
    if not force and os.path.lexists(destination):
        raise FileExistsError(f"Output already exists: {destination}; use --force to replace it.")
    fd, temporary_name = tempfile.mkstemp(prefix=".bigint-wav-", suffix=".tmp",
                                          dir=destination.parent)
    temporary = Path(temporary_name)
    try:
        with os.fdopen(fd, "wb") as stream:
            yield stream
            stream.flush()
            os.fsync(stream.fileno())
        check_cancelled(cancelled)
        if force:
            os.replace(temporary, destination)
        elif os.name == "nt":
            os.rename(temporary, destination)  # Windows: fails if destination exists.
        else:
            os.link(temporary, destination)    # POSIX: atomic, does not replace.
    finally:
        try:
            temporary.unlink()
        except FileNotFoundError:
            pass


def _write_audio(value: int, stream: BinaryIO, *,
                 progress: Callable[[int, int], None] | None = None,
                 cancelled: Callable[[], bool] | None = None) -> dict:
    check_cancelled(cancelled)
    code = integer_code(value)
    details = layout(code.bit_length())
    stream.write(wav_header(details["pcm_bytes"]))
    stream.write(GUARD)
    symbols = (symbol(0), symbol(1))
    block = bytearray()
    count = details["encoded_bits"]
    if progress is not None:
        progress(0, count)
    for done, bit in enumerate(code_bits(code), 1):
        block.extend(symbols[bit])
        if len(block) >= BLOCK_SYMBOLS * SYMBOL_BYTES:
            check_cancelled(cancelled)
            stream.write(block)
            block.clear()
            if progress is not None:
                progress(done, count)
    check_cancelled(cancelled)
    if block:
        stream.write(block)
    stream.write(GUARD)
    if progress is not None:
        progress(count, count)
    return details


def encode_integer(value: int, destination: str | Path, *, force: bool = False,
                   max_bytes: int | None = None,
                   progress: Callable[[int, int], None] | None = None,
                   cancelled: Callable[[], bool] | None = None) -> dict:
    """Encode any representable integer into canonical audio; return file layout."""
    check_cancelled(cancelled)
    details = plan_integer(value)
    if max_bytes is not None:
        if max_bytes < 0:
            raise CodecError("max_bytes cannot be negative.")
        if details["file_bytes"] > max_bytes:
            raise CodecError(f"Output needs {details['file_bytes']} bytes, exceeding "
                             f"--max-bytes {max_bytes}; no output was written.")
    with output_file(Path(destination), force, cancelled=cancelled) as stream:
        _write_audio(value, stream, progress=progress, cancelled=cancelled)
    return details


def read_exact(stream: BinaryIO, size: int) -> bytes:
    data = stream.read(size)
    if len(data) != size:
        raise CodecError("Truncated file.")
    return data


def _read_header(stream: BinaryIO) -> dict:
    prefix = read_exact(stream, 12)
    if prefix[:4] == b"RIFF":
        header = prefix + read_exact(stream, 32)
        data_bytes = struct.unpack_from("<I", header, 40)[0]
    elif prefix[:4] == b"RF64":
        header = prefix + read_exact(stream, 68)
        data_bytes = struct.unpack_from("<Q", header, 28)[0]
    else:
        raise CodecError("Expected a BIGINT-WAV v1 RIFF/WAVE or RF64/WAVE file.")
    if header != wav_header(data_bytes):
        raise CodecError("Noncanonical WAV header or unsupported audio format.")
    payload_bytes = data_bytes - 2 * len(GUARD)
    if payload_bytes < SYMBOL_BYTES or payload_bytes % SYMBOL_BYTES:
        raise CodecError("Invalid guards/symbol count in PCM length.")
    return layout(payload_bytes // SYMBOL_BYTES)


def _read_audio(stream: BinaryIO, *,
                progress: Callable[[int, int], None] | None = None,
                cancelled: Callable[[], bool] | None = None) -> tuple[int, dict]:
    check_cancelled(cancelled)
    details = _read_header(stream)
    position = stream.tell()
    actual_bytes = stream.seek(0, os.SEEK_END)
    stream.seek(position)
    if actual_bytes != details["file_bytes"]:
        raise CodecError("Declared WAV length differs from actual file length.")
    if read_exact(stream, len(GUARD)) != GUARD:
        raise CodecError("Invalid leading silence.")
    count = details["encoded_bits"]
    if progress is not None:
        progress(0, count)
    packed = bytearray((count + 7) // 8)
    symbols = (symbol(0), symbol(1))
    # Every PCM byte is checked; no hash or header payload is used to recover n.
    for block_start in range(0, count, BLOCK_SYMBOLS):
        check_cancelled(cancelled)
        block_count = min(BLOCK_SYMBOLS, count - block_start)
        block = read_exact(stream, block_count * SYMBOL_BYTES)
        for offset in range(block_count):
            piece = block[offset * SYMBOL_BYTES:(offset + 1) * SYMBOL_BYTES]
            index = block_start + offset
            if piece == symbols[0]:
                bit = 0
            elif piece == symbols[1]:
                bit = 1
            else:
                raise CodecError(f"Invalid PCM symbol at bit {index}; the audio was modified.")
            if index == 0 and bit != 1:
                raise CodecError("Noncanonical integer: leading binary zero.")
            packed[index // 8] |= bit << (7 - index % 8)
        if progress is not None:
            progress(block_start + block_count, count)
    check_cancelled(cancelled)
    if read_exact(stream, len(GUARD)) != GUARD:
        raise CodecError("Invalid trailing silence.")
    if stream.read(1):
        raise CodecError("Unexpected bytes after audio.")
    code = int.from_bytes(packed, "big") >> ((8 - count % 8) % 8)
    return code_integer(code), details


def decode_integer(source: str | Path, *,
                   progress: Callable[[int, int], None] | None = None,
                   cancelled: Callable[[], bool] | None = None) -> int:
    """Decode and strictly validate this protocol's lossless PCM sample sequence."""
    with Path(source).open("rb") as stream:
        value, _ = _read_audio(stream, progress=progress, cancelled=cancelled)
    return value


def self_test() -> bool:
    """Run deterministic tests, including independent format/sample invariants."""
    import random
    import unittest
    import wave

    def encoded(value: int) -> bytes:
        stream = io.BytesIO()
        _write_audio(value, stream)
        return stream.getvalue()

    class CodecTests(unittest.TestCase):
        def test_known_integer_codes(self):
            for value, expected in [(0, "1"), (-1, "10"), (1, "11"),
                                    (-2, "100"), (2, "101"), (713, "10110010011")]:
                self.assertEqual("".join(map(str, code_bits(integer_code(value)))), expected)

        def test_samples_and_frequencies(self):
            self.assertEqual(struct.unpack_from("<h", symbol(0), 252 * 2)[0], -4096)
            self.assertEqual(struct.unpack_from("<h", symbol(1), 252 * 2)[0], 8192)
            for bit, period in [(0, 96), (1, 48)]:
                pcm = struct.unpack(f"<{SYMBOL_FRAMES}h", symbol(bit))
                self.assertEqual(len(symbol(bit)), SYMBOL_BYTES)
                self.assertLessEqual(max(map(abs, pcm)), AMPLITUDE)
                self.assertEqual(pcm[0], 0)
                self.assertEqual(pcm[TONE_FRAMES - 1], 0)
                self.assertEqual(pcm[TONE_FRAMES:], (0,) * GAP_FRAMES)
                self.assertEqual(pcm[480:960], pcm[480 + period:960 + period])
                crossings = sum(pcm[t - 1] <= 0 < pcm[t] for t in range(481, 2881))
                self.assertEqual(crossings, 25 if bit == 0 else 50)

        def test_small_domain_injective_and_roundtrip(self):
            seen_pcm = set()
            for value in range(-128, 129):
                data = encoded(value)
                pcm = data[44:]
                self.assertNotIn(pcm, seen_pcm)
                seen_pcm.add(pcm)
                self.assertEqual(_read_audio(io.BytesIO(data))[0], value)

        def test_independent_wave_reader(self):
            data = encoded(713)
            with wave.open(io.BytesIO(data), "rb") as wav:
                self.assertEqual(wav.getparams()[:4], (1, 2, 48000, 62400))
                self.assertEqual(wav.getcomptype(), "NONE")
                self.assertEqual(len(wav.readframes(wav.getnframes())), 124800)
            self.assertEqual(len(data), 124844)

        def test_repeatability_and_input_spelling(self):
            expected = encoded(713)
            for literal in ["713", "+00713", "0x2c9", "0o1311", "0b1011001001", "7_13"]:
                self.assertEqual(encoded(parse_integer(literal)), expected)
            self.assertEqual(encoded(parse_integer("-0")), encoded(0))

        def test_large_values_and_bit_boundaries(self):
            rng = random.Random(20261204)  # Test data only; never used in encoding.
            for width in [1, 7, 8, 9, 63, 64, 65, 127, 255, 256, 1024, 4096]:
                for value in [1 << width, (1 << width) - 1, rng.getrandbits(width)]:
                    for signed in (value, -value):
                        data = encoded(signed)
                        self.assertEqual(_read_audio(io.BytesIO(data))[0], signed)

        def test_decimal_beyond_python_default_limit(self):
            # Test text conversion separately; emitting 5001 digits would be ~160 MB.
            source = "9" * 5001
            value = parse_integer(source)
            self.assertEqual(format_integer(value), source)
            self.assertEqual(format_integer(-value), "-" + source)
            for base in [2, 8, 16]:
                self.assertEqual(parse_integer(format_integer(-value, base)), -value)
            self.assertEqual(code_integer(integer_code(value)), value)

        def test_invalid_literals(self):
            for text in ["", " ", "+", "--1", "1.0", "1e6", "0x", "0b102", "0o8",
                         "1__0", "_1", "1_", "0x_FF", "1 2", "1\n2", "123;exit()", "\u0661"]:
                with self.subTest(text=text), self.assertRaises(CodecError):
                    parse_integer(text)
            self.assertEqual(parse_integer("-0xFF"), -255)
            self.assertEqual(parse_integer("0008"), 8)
            for invalid in [1.0, True, "1"]:
                with self.assertRaises(TypeError):
                    integer_code(invalid)

        def test_truncation_extra_bytes_header_and_pcm_damage(self):
            original = encoded(713)
            for damaged in [original[:10], original[:-1], original + b"\x00"]:
                with self.assertRaises(CodecError):
                    _read_audio(io.BytesIO(damaged))
            for position in [0, 4, 8, 16, 20, 22, 24, 34, 36, 40, 44,
                             44 + len(GUARD) + 10, len(original) - 1]:
                damaged = bytearray(original)
                damaged[position] ^= 1
                with self.subTest(position=position), self.assertRaises(CodecError):
                    _read_audio(io.BytesIO(damaged))

        def test_leading_zero_rejected(self):
            damaged = bytearray(encoded(1))
            start = 44 + len(GUARD)
            damaged[start:start + SYMBOL_BYTES] = symbol(0)
            with self.assertRaisesRegex(CodecError, "leading binary zero"):
                _read_audio(io.BytesIO(damaged))

        def test_riff_rf64_header_boundary(self):
            max_riff_bits = (UINT32_MAX - 36 - 2 * len(GUARD)) // SYMBOL_BYTES
            for count, expected in [(max_riff_bits, b"RIFF"), (max_riff_bits + 1, b"RF64")]:
                details = layout(count)
                header = wav_header(details["pcm_bytes"])
                self.assertEqual(header[:4], expected)
                self.assertEqual(_read_header(io.BytesIO(header)), details)
                if expected == b"RF64":
                    self.assertEqual(len(header), 80)
                    self.assertEqual(header[12:16], b"ds64")
                    self.assertEqual(struct.unpack_from("<Q", header, 20)[0], details["file_bytes"] - 8)
                    self.assertEqual(struct.unpack_from("<Q", header, 36)[0], details["sample_frames"])
            with self.assertRaises(CodecError):
                wav_header(UINT64_MAX - 1)
            with self.assertRaises(CodecError):
                wav_header(1)

        def test_size_plan_and_limit(self):
            for value in [0, -1, 1, 713, 1 << 100]:
                self.assertEqual(plan_integer(value)["file_bytes"], len(encoded(value)))
            with tempfile.TemporaryDirectory() as directory:
                target = Path(directory) / "limited.wav"
                with self.assertRaises(CodecError):
                    encode_integer(713, target, max_bytes=1)
                self.assertFalse(target.exists())

        def test_files_and_overwrite_protection(self):
            with tempfile.TemporaryDirectory() as directory:
                target = Path(directory) / "integer.wav"
                encode_integer(-713, target)
                before = target.read_bytes()
                self.assertEqual(decode_integer(target), -713)
                with self.assertRaises(FileExistsError):
                    encode_integer(714, target)
                self.assertEqual(target.read_bytes(), before)
                encode_integer(714, target, force=True)
                self.assertEqual(decode_integer(target), 714)
                with self.assertRaises(RuntimeError):
                    with output_file(target, force=True) as stream:
                        stream.write(b"incomplete")
                        raise RuntimeError("simulated failure")
                self.assertEqual(decode_integer(target), 714)
                self.assertEqual(sorted(p.name for p in Path(directory).iterdir()), ["integer.wav"])

        def test_progress_and_cancellation_preserve_output(self):
            progress = []
            with tempfile.TemporaryDirectory() as directory:
                target = Path(directory) / "output.wav"
                target.write_bytes(b"original output")
                def report(done, total):
                    progress.append((done, total))
                with self.assertRaises(ConversionCancelled):
                    encode_integer(1 << 1000, target, force=True, progress=report,
                                   cancelled=lambda: bool(progress and progress[-1][0] >= 64))
                self.assertEqual(target.read_bytes(), b"original output")
                self.assertEqual(list(Path(directory).iterdir()), [target])
                progress.clear()
                encode_integer(713, target, force=True, progress=report)
                self.assertEqual(progress[0], (0, 11))
                self.assertEqual(progress[-1], (11, 11))
                self.assertEqual(target.read_bytes(), encoded(713))
                with self.assertRaises(ConversionCancelled):
                    decode_integer(target, cancelled=lambda: True)
                with self.assertRaises(ConversionCancelled):
                    parse_integer("713", cancelled=lambda: True)

        def test_ui_command_routing_without_loading_tk(self):
            from unittest.mock import patch
            with patch(__name__ + ".launch_ui", return_value=0) as launcher:
                for arguments in [[], ["ui"], ["gui"], ["--ui"]]:
                    self.assertEqual(main(arguments), 0)
                self.assertEqual(launcher.call_count, 4)

    result = unittest.TextTestRunner(verbosity=2).run(
        unittest.defaultTestLoader.loadTestsFromTestCase(CodecTests))
    return result.wasSuccessful()


def load_cli_integer(args: argparse.Namespace) -> int:
    if (args.integer is None) == (args.input_file is None):
        raise CodecError("Provide exactly one integer argument or --input-file PATH.")
    if args.input_file is not None:
        if args.input_file == "-":
            text = sys.stdin.read().lstrip("\ufeff")
        else:
            text = Path(args.input_file).read_text(encoding="utf-8-sig")
        return parse_integer(text)
    return parse_integer(args.integer)


def ensure_distinct_paths(source: str | None, destination: str | None) -> None:
    if source is None or source == "-" or destination is None:
        return
    a, b = Path(source), Path(destination)
    if a.resolve() == b.resolve() or (a.exists() and b.exists() and os.path.samefile(a, b)):
        raise CodecError("Input and output must be different files.")


class BigIntWavUI:
    """Single-window operating surface; every Tk access stays on the UI thread."""

    PREVIEW_CHARACTERS = 8192

    def __init__(self, root):
        import queue
        import threading
        import tkinter as tk
        from tkinter import filedialog, scrolledtext, ttk

        self.root, self.tk, self.ttk = root, tk, ttk
        self.filedialog = filedialog
        self.events = queue.Queue()
        self.cancel_event = threading.Event()
        self.busy = False
        self.closing = False
        self.last_error = None
        self.decoded_text = None
        self.decoded_source = None
        self.play_path = None
        self.controls = []
        self.root.title(f"BigInt WAV | {VERSION}")
        self.root.geometry("960x820")
        self.root.minsize(800, 780)
        self.root.protocol("WM_DELETE_WINDOW", self.close)
        self.root.columnconfigure(0, weight=1)
        self.root.rowconfigure(0, weight=1)
        style = ttk.Style(root)
        if "vista" in style.theme_names():
            style.theme_use("vista")
        style.configure("Heading.TLabel", font=("Segoe UI", 19, "bold"))
        style.configure("Subheading.TLabel", font=("Segoe UI", 10))

        shell = ttk.Frame(root, padding=18)
        shell.grid(sticky="nsew")
        shell.columnconfigure(0, weight=1)
        shell.rowconfigure(2, weight=1)
        ttk.Label(shell, text="BigInt / WAV", style="Heading.TLabel").grid(sticky="w")
        ttk.Label(shell, text="Create an exact sound encoding. Recover the original integer.",
                  style="Subheading.TLabel").grid(row=1, sticky="w", pady=(4, 14))
        self.tabs = ttk.Notebook(shell)
        self.tabs.grid(row=2, sticky="nsew")
        self.encode_tab = ttk.Frame(self.tabs, padding=16)
        self.decode_tab = ttk.Frame(self.tabs, padding=16)
        protocol_tab = ttk.Frame(self.tabs, padding=12)
        for tab, name in [(self.encode_tab, "Encode"), (self.decode_tab, "Decode / verify"),
                          (protocol_tab, "Protocol / help")]:
            self.tabs.add(tab, text=name)
            tab.columnconfigure(0, weight=1)

        self.mode = tk.StringVar(root, "typed")
        self.integer_file = tk.StringVar(root)
        self.wav_output = tk.StringVar(root, str(Path.cwd() / "integer.wav"))
        self.wav_input = tk.StringVar(root)
        self.max_bytes = tk.StringVar(root)
        self.replace = tk.BooleanVar(root, False)
        self.base = tk.StringVar(root, "10")
        self.status = tk.StringVar(root, "Ready. Enter an integer or select a text file.")

        source_modes = ttk.Frame(self.encode_tab)
        source_modes.grid(row=0, sticky="ew")
        for label, value in [("Enter integer", "typed"), ("Read text file", "file")]:
            control = ttk.Radiobutton(source_modes, text=label, variable=self.mode,
                                      value=value, command=self._update_controls)
            control.pack(side="left", padx=(0, 18))
            self.controls.append(control)
        self.integer_text = scrolledtext.ScrolledText(
            self.encode_tab, height=5, wrap="word", undo=True, font=("Consolas", 11))
        self.integer_text.grid(row=1, sticky="nsew", pady=(10, 4))
        self.integer_text.insert("1.0", "713")
        self.encode_tab.rowconfigure(1, weight=1)
        ttk.Label(self.encode_tab, text="Signed decimal, 0x hex, 0o octal, or 0b binary.").grid(
            row=2, sticky="w", pady=(0, 10))
        self.file_entry, self.file_button = self._path_row(
            self.encode_tab, 3, "Integer file", self.integer_file, self._browse_integer)
        self._path_row(self.encode_tab, 4, "Output WAV", self.wav_output, self._browse_output)
        options = ttk.Frame(self.encode_tab)
        options.grid(row=5, sticky="ew", pady=(8, 8))
        ttk.Label(options, text="Maximum output bytes (optional)").pack(side="left")
        limit = ttk.Entry(options, textvariable=self.max_bytes, width=18)
        limit.pack(side="left", padx=(10, 0))
        self.controls.append(limit)
        actions = ttk.Frame(self.encode_tab)
        actions.grid(row=6, sticky="ew", pady=(10, 0))
        self.estimate_button = self._button(actions, "Estimate size / duration", lambda: self.encode(True))
        self.encode_button = self._button(actions, "Encode WAV", self.encode)

        self._path_row(self.decode_tab, 0, "Input WAV", self.wav_input, self._browse_wav)
        decode_options = ttk.Frame(self.decode_tab)
        decode_options.grid(row=1, sticky="ew", pady=(12, 8))
        ttk.Label(decode_options, text="Recovered integer base").pack(side="left")
        self.base_box = ttk.Combobox(decode_options, textvariable=self.base,
                                     values=("2", "8", "10", "16"), state="readonly", width=6)
        self.base_box.pack(side="left", padx=10)
        self.controls.append(self.base_box)
        self.decode_button = self._button(decode_options, "Decode", self.decode)
        self.verify_button = self._button(decode_options, "Verify WAV", lambda: self.decode(True))
        ttk.Label(self.decode_tab, text="Recovered integer preview").grid(row=2, sticky="w", pady=(8, 4))
        self.result_text = scrolledtext.ScrolledText(
            self.decode_tab, height=8, wrap="word", state="disabled", font=("Consolas", 11))
        self.result_text.grid(row=3, sticky="nsew")
        self.decode_tab.rowconfigure(3, weight=1)
        result_actions = ttk.Frame(self.decode_tab)
        result_actions.grid(row=4, sticky="ew", pady=(10, 0))
        self.save_button = self._button(result_actions, "Save integer...", self._save_dialog)
        ttk.Label(result_actions, text="Saves every digit, including those beyond the preview.").pack(
            side="left", padx=8)
        self.wav_input.trace_add("write", self._invalidate_decoded)
        self.base.trace_add("write", self._invalidate_decoded)

        protocol_tab.rowconfigure(0, weight=1)
        protocol = scrolledtext.ScrolledText(protocol_tab, wrap="word", font=("Consolas", 10))
        protocol.grid(sticky="nsew")
        protocol.insert("1.0", __doc__)
        protocol.configure(state="disabled")

        common = ttk.Frame(shell)
        common.grid(row=3, sticky="ew", pady=(12, 8))
        replacement = ttk.Checkbutton(common, text="Replace existing output files", variable=self.replace)
        replacement.pack(side="left")
        self.controls.append(replacement)
        playback = ttk.Frame(common)
        playback.pack(side="right")
        self.play_button = self._button(playback, "Play WAV (Windows)", self.play)
        self.stop_button = ttk.Button(playback, text="Stop", command=self.stop)
        self.stop_button.pack(side="left")
        if sys.platform != "win32":
            self.stop_button.state(["disabled"])

        activity = ttk.LabelFrame(shell, text="Result / activity", padding=8)
        activity.grid(row=4, sticky="nsew")
        activity.columnconfigure(0, weight=1)
        self.activity = scrolledtext.ScrolledText(activity, height=5, wrap="word", state="disabled")
        self.activity.grid(sticky="ew")
        footer = ttk.Frame(shell)
        footer.grid(row=5, sticky="ew", pady=(10, 0))
        footer.columnconfigure(0, weight=1)
        ttk.Label(footer, textvariable=self.status, wraplength=680).grid(sticky="w")
        self.cancel_button = ttk.Button(footer, text="Cancel", command=self.cancel)
        self.cancel_button.grid(row=0, column=1, padx=(10, 0))
        self.progress = ttk.Progressbar(shell, mode="determinate", maximum=100)
        self.progress.grid(row=6, sticky="ew", pady=(8, 0))
        self._update_controls()
        self.root.bind("<Control-Return>", self._shortcut)
        self.poll_id = self.root.after(75, self._poll)

    def _button(self, parent, text, command):
        button = self.ttk.Button(parent, text=text, command=command)
        button.pack(side="left", padx=(0, 8))
        self.controls.append(button)
        return button

    def _path_row(self, parent, row, label, variable, command):
        frame = self.ttk.Frame(parent)
        frame.grid(row=row, sticky="ew", pady=5)
        frame.columnconfigure(1, weight=1)
        self.ttk.Label(frame, text=label, width=12).grid(sticky="w")
        entry = self.ttk.Entry(frame, textvariable=variable)
        entry.grid(row=0, column=1, sticky="ew", padx=(0, 8))
        browse = self.ttk.Button(frame, text="Browse...", command=command)
        browse.grid(row=0, column=2)
        self.controls.extend([entry, browse])
        return entry, browse

    @staticmethod
    def _replace_text(widget, text):
        widget.configure(state="normal")
        widget.delete("1.0", "end")
        widget.insert("1.0", text)
        widget.configure(state="disabled")

    def _update_controls(self):
        for control in self.controls:
            control.state(["disabled"] if self.busy else ["!disabled"])
        self.cancel_button.state(["!disabled"] if self.busy and not self.cancel_event.is_set()
                                 else ["disabled"])
        self.integer_text.configure(state="normal" if not self.busy and self.mode.get() == "typed"
                                    else "disabled")
        if self.mode.get() != "file":
            self.file_entry.state(["disabled"])
            self.file_button.state(["disabled"])
        if self.decoded_text is None:
            self.save_button.state(["disabled"])
        if self.play_path is None or sys.platform != "win32":
            self.play_button.state(["disabled"])

    def _invalidate_decoded(self, *_):
        self.decoded_text = self.decoded_source = None
        self._replace_text(self.result_text, "")
        self.save_button.state(["disabled"])

    def _browse_integer(self):
        path = self.filedialog.askopenfilename(parent=self.root, title="Select integer text file",
                                               filetypes=[("Text files", "*.txt"), ("All files", "*")])
        if path:
            self.integer_file.set(path)

    def _browse_output(self):
        path = self.filedialog.asksaveasfilename(parent=self.root, title="Choose output WAV",
                                                 defaultextension=".wav", initialfile="integer.wav",
                                                 confirmoverwrite=False, filetypes=[("WAV audio", "*.wav")])
        if path:
            self.wav_output.set(path)

    def _browse_wav(self):
        path = self.filedialog.askopenfilename(parent=self.root, title="Select encoded WAV",
                                               filetypes=[("WAV audio", "*.wav"), ("All files", "*")])
        if path:
            self.wav_input.set(path)

    def _launch(self, label, job):
        import threading
        if self.busy or self.closing:
            return
        self.busy = True
        self.last_error = None
        self.cancel_event.clear()
        self.status.set(label + "...")
        self.progress.configure(mode="indeterminate")
        self.progress.start(15)
        self._replace_text(self.activity, label + "...")
        self._update_controls()

        def worker():
            import time
            previous = 0.0

            def report(done, total):
                nonlocal previous
                now = time.monotonic()
                # Bound queue growth even when cached audio is processed very fast.
                if done in (0, total) or now - previous >= 0.08:
                    self.events.put(("progress", (done, total)))
                    previous = now
            try:
                result = job(report, self.cancel_event.is_set)
                self.events.put(("result", result))
            except ConversionCancelled:
                self.events.put(("cancelled", None))
            except FileExistsError:
                self.events.put(("error", "The output already exists. Choose another filename or "
                                 "select Replace existing output files."))
            except Exception as error:
                message = (str(error) or type(error).__name__).replace("--max-bytes", "Maximum output bytes")
                self.events.put(("error", message))

        threading.Thread(target=worker, name="bigint-wav-worker", daemon=True).start()

    def _poll(self):
        import queue
        try:
            while True:
                event, payload = self.events.get_nowait()
                if event == "progress":
                    done, total = payload
                    self.progress.stop()
                    self.progress.configure(mode="determinate", value=100 * done / total)
                    if not self.cancel_event.is_set():
                        self.status.set(f"Processing audio: {done:,} / {total:,} binary symbols")
                    continue
                self.busy = False
                self.progress.stop()
                self.progress.configure(mode="determinate", value=100 if event == "result" else 0)
                if event == "result":
                    self._show_result(payload)
                elif event == "error":
                    self.last_error = payload
                    self.status.set("Operation failed. See the result below.")
                    self._replace_text(self.activity, "Error: " + payload)
                else:
                    self.status.set("Cancelled. No incomplete output was published.")
                    self._replace_text(self.activity, self.status.get())
                self._update_controls()
        except queue.Empty:
            pass
        if self.closing and not self.busy:
            self.stop()
            self.root.destroy()
            return
        self.poll_id = self.root.after(75, self._poll)

    def _show_result(self, result):
        self.status.set(result["message"])
        details = result.get("details")
        lines = [result["message"]]
        if details:
            lines.append(f"{details['container']} | {details['encoded_bits']:,} symbols | "
                         f"{details['duration_seconds']} seconds | {details['file_bytes']:,} bytes")
        if "path" in result:
            lines.append(result["path"])
        self._replace_text(self.activity, "\n".join(lines))
        if "audio" in result:
            self.play_path = result["audio"]
        if result.get("encoded"):
            self.wav_input.set(result["audio"])
        if "integer_text" in result:
            self.decoded_text = result["integer_text"]
            self.decoded_source = result["audio"]
            preview = self.decoded_text[:self.PREVIEW_CHARACTERS]
            if len(self.decoded_text) > self.PREVIEW_CHARACTERS:
                preview += "\n\n[Preview shortened. Save integer to retain every digit.]"
            self._replace_text(self.result_text, preview)

    def encode(self, estimate=False):
        if self.busy:
            return
        # Capture every widget value before handing work to the background thread.
        mode = self.mode.get()
        entered = self.integer_text.get("1.0", "end-1c") if mode == "typed" else None
        source = self.integer_file.get().strip() if mode == "file" else None
        destination = self.wav_output.get().strip()
        limit_text, force = self.max_bytes.get().strip(), self.replace.get()

        def job(progress, cancelled):
            if source is not None:
                if not source:
                    raise CodecError("Choose an integer text file.")
                text = Path(source).read_text(encoding="utf-8-sig")
            else:
                text = entered
            value = parse_integer(text, cancelled=cancelled)
            check_cancelled(cancelled)
            if estimate:
                return {"message": "Estimate complete.", "details": plan_integer(value)}
            if not destination:
                raise CodecError("Choose an output WAV path.")
            limit = parse_integer(limit_text, cancelled=cancelled) if limit_text else None
            ensure_distinct_paths(source, destination)
            details = encode_integer(value, destination, force=force, max_bytes=limit,
                                     progress=progress, cancelled=cancelled)
            path = str(Path(destination).absolute())
            return {"message": "WAV created.", "details": details, "path": path,
                    "audio": path, "encoded": True}
        self._launch("Estimating" if estimate else "Encoding WAV", job)

    def decode(self, verify=False):
        if self.busy:
            return
        source, base = self.wav_input.get().strip(), int(self.base.get())
        self._invalidate_decoded()

        def job(progress, cancelled):
            if not source:
                raise CodecError("Choose an encoded WAV file.")
            with Path(source).open("rb") as stream:
                value, details = _read_audio(stream, progress=progress, cancelled=cancelled)
            path = str(Path(source).absolute())
            result = {"message": "WAV verified." if verify else "Integer recovered.",
                      "details": details, "path": path, "audio": path}
            if not verify:
                result["integer_text"] = format_integer(value, base, cancelled=cancelled)
            check_cancelled(cancelled)
            return result
        self._launch("Verifying WAV" if verify else "Decoding WAV", job)

    def _save_dialog(self):
        if self.busy or self.decoded_text is None:
            return
        path = self.filedialog.asksaveasfilename(parent=self.root, title="Save recovered integer",
                                                 defaultextension=".txt", initialfile="recovered.txt",
                                                 confirmoverwrite=False, filetypes=[("Text files", "*.txt")])
        if path:
            self.save_integer(path)

    def save_integer(self, destination):
        if self.busy or self.decoded_text is None:
            return
        text, source, force = self.decoded_text, self.decoded_source, self.replace.get()

        def job(progress, cancelled):
            ensure_distinct_paths(source, destination)
            with output_file(Path(destination), force, cancelled=cancelled) as stream:
                for start in range(0, len(text), 65536):
                    check_cancelled(cancelled)
                    stream.write(text[start:start + 65536].encode("ascii"))
                stream.write(b"\n")
            return {"message": "Recovered integer saved.", "path": str(Path(destination).absolute())}
        self._launch("Saving integer", job)

    def play(self):
        if self.busy or self.play_path is None or sys.platform != "win32":
            return
        try:
            import winsound
            winsound.PlaySound(self.play_path, winsound.SND_FILENAME | winsound.SND_ASYNC | winsound.SND_NODEFAULT)
            self.status.set("Playing WAV. Use Stop to end playback.")
        except (ImportError, OSError, RuntimeError) as error:
            self._replace_text(self.activity, f"Playback unavailable: {error}\nOpen the WAV in your audio player.")

    def stop(self):
        if sys.platform == "win32":
            try:
                import winsound
                winsound.PlaySound(None, 0)
            except (ImportError, OSError, RuntimeError):
                pass

    def cancel(self):
        if self.busy:
            self.cancel_event.set()
            self.status.set("Cancelling; waiting for the current operation to return...")
            self._update_controls()

    def close(self):
        self.closing = True
        if self.busy:
            self.cancel()
        else:
            self.stop()
            self.root.after_cancel(self.poll_id)
            self.root.destroy()

    def _shortcut(self, _event):
        if self.tabs.select() == str(self.encode_tab):
            self.encode()
        elif self.tabs.select() == str(self.decode_tab):
            self.decode()
        return "break"


def ui_self_test() -> bool:
    """Exercise actual Tk controls and the worker/event bridge without file dialogs."""
    import time
    import unittest
    try:
        import tkinter as tk
        root = tk.Tk()
    except (ImportError, RuntimeError) as error:
        raise CodecError(f"UI tests need Tkinter and a desktop: {error}") from error
    except Exception as error:
        raise CodecError(f"Cannot initialise Tk for UI tests: {error}") from error
    root.withdraw()
    app = BigIntWavUI(root)

    class SurfaceTests(unittest.TestCase):
        def wait_for_job(self):
            deadline = time.monotonic() + 20
            while app.busy and time.monotonic() < deadline:
                root.update()
                time.sleep(0.01)
            self.assertFalse(app.busy, "UI worker did not finish")

        def set_integer(self, literal):
            app.mode.set("typed")
            app._update_controls()
            app.integer_text.delete("1.0", "end")
            app.integer_text.insert("1.0", literal)

        def test_encode_estimate_decode_verify_and_save(self):
            with tempfile.TemporaryDirectory() as directory:
                audio = Path(directory) / "integer.wav"
                recovered = Path(directory) / "recovered.txt"
                self.set_integer("-713")
                app.wav_output.set(str(audio))
                app.estimate_button.invoke()
                self.wait_for_job()
                self.assertIsNone(app.last_error)
                self.assertFalse(audio.exists())
                app.encode_button.invoke()
                self.wait_for_job()
                self.assertIsNone(app.last_error)
                self.assertEqual(decode_integer(audio), -713)
                self.assertEqual(app.wav_input.get(), str(audio.absolute()))
                app.base.set("16")
                app.decode_button.invoke()
                self.wait_for_job()
                self.assertEqual(app.decoded_text, "-0x2c9")
                app.save_integer(str(recovered))
                self.wait_for_job()
                self.assertEqual(recovered.read_text().strip(), "-0x2c9")
                app.verify_button.invoke()
                self.wait_for_job()
                self.assertIsNone(app.last_error)
                self.assertEqual(app.status.get(), "WAV verified.")

        def test_file_input_limit_overwrite_and_errors(self):
            with tempfile.TemporaryDirectory() as directory:
                source, target = Path(directory) / "integer.txt", Path(directory) / "sound.wav"
                source.write_text("0b1011001001", encoding="utf-8")
                app.mode.set("file")
                app._update_controls()
                app.integer_file.set(str(source))
                app.wav_output.set(str(target))
                app.max_bytes.set("1")
                app.encode_button.invoke()
                self.wait_for_job()
                self.assertIn("exceeding", app.last_error)
                self.assertFalse(target.exists())
                app.max_bytes.set("")
                app.encode_button.invoke()
                self.wait_for_job()
                self.assertEqual(decode_integer(target), 713)
                before = target.read_bytes()
                app.encode_button.invoke()
                self.wait_for_job()
                self.assertIn("already exists", app.last_error)
                self.assertEqual(target.read_bytes(), before)
                self.set_integer("invalid integer")
                app.estimate_button.invoke()
                self.wait_for_job()
                self.assertIn("Expected one signed", app.last_error)
                self.assertFalse(app.encode_button.instate(["disabled"]))

        def test_cancel_worker_and_reenable_controls(self):
            def job(progress, cancelled):
                while not cancelled():
                    time.sleep(0.005)
                check_cancelled(cancelled)
            app._launch("Testing cancellation", job)
            self.assertTrue(app.encode_button.instate(["disabled"]))
            app.cancel_button.invoke()
            self.wait_for_job()
            self.assertIn("Cancelled", app.status.get())
            self.assertFalse(app.encode_button.instate(["disabled"]))

        def test_preview_truncation_retains_full_text(self):
            text = "9" * (app.PREVIEW_CHARACTERS + 100)
            app._show_result({"message": "Integer recovered.", "integer_text": text, "audio": "source.wav"})
            self.assertEqual(app.decoded_text, text)
            self.assertIn("Preview shortened", app.result_text.get("1.0", "end"))
            with tempfile.TemporaryDirectory() as directory:
                target = Path(directory) / "full.txt"
                app.save_integer(str(target))
                self.wait_for_job()
                self.assertEqual(target.read_text().strip(), text)
            app.base.set("10")
            self.assertIsNone(app.decoded_text)
            self.assertTrue(app.save_button.instate(["disabled"]))

    try:
        result = unittest.TextTestRunner(verbosity=2).run(
            unittest.defaultTestLoader.loadTestsFromTestCase(SurfaceTests))
        return result.wasSuccessful()
    finally:
        app.cancel_event.set()
        deadline = time.monotonic() + 5
        while app.busy and time.monotonic() < deadline:
            root.update()
            time.sleep(0.01)
        app.close()


def launch_ui() -> int:
    """Public UI entry point; CLI imports do not require Tkinter."""
    try:
        import tkinter as tk
    except ImportError as error:
        raise CodecError("The UI requires Tkinter/Tcl-Tk. Enable Tcl/Tk in your Python "
                         "installation; CLI encode/decode commands remain available.") from error
    try:
        root = tk.Tk()
    except tk.TclError as error:
        raise CodecError(f"Cannot open the desktop UI: {error}. Check 'python -m tkinter'.") from error
    try:
        BigIntWavUI(root)
        root.mainloop()
    finally:
        try:
            root.destroy()
        except tk.TclError:
            pass
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Canonical BigInt -> reversible, unique PCM WAV. Standard library only.",
        epilog="Run 'ui' for the desktop interface; 'specification' for the mathematical protocol.")
    parser.add_argument("--version", action="version", version=f"BIGINT-WAV {VERSION}")
    commands = parser.add_subparsers(dest="command", required=True)
    for name in ("encode", "plan"):
        item = commands.add_parser(name, help="Write canonical WAV" if name == "encode" else "Estimate WAV size/duration")
        item.add_argument("integer", nargs="?", help="Signed decimal, 0x hex, 0o octal, or 0b binary")
        item.add_argument("--input-file", help="Read one integer from a UTF-8 file; '-' reads stdin")
        if name == "encode":
            item.add_argument("-o", "--output", required=True, help="Destination .wav path")
            item.add_argument("--force", action="store_true", help="Replace an existing output after successful generation")
            item.add_argument("--max-bytes", type=int, help="Reject output larger than this many bytes before writing")
    decoder = commands.add_parser("decode", help="Validate audio and recover the exact integer")
    decoder.add_argument("input", help="Canonical WAV generated by this program")
    decoder.add_argument("-o", "--output", help="Write integer text here instead of stdout")
    decoder.add_argument("--base", type=int, choices=(2, 8, 10, 16), default=10)
    decoder.add_argument("--force", action="store_true", help="Replace an existing output text file")
    verifier = commands.add_parser("verify", help="Validate all PCM bytes and print file information")
    verifier.add_argument("input")
    commands.add_parser("ui", aliases=["gui"], help="Open the desktop operating surface (requires Tkinter)")
    tests = commands.add_parser("self-test", help="Run deterministic correctness tests; no external packages")
    tests.add_argument("--ui", action="store_true", help="Also exercise desktop controls; requires Tkinter and a display")
    commands.add_parser("specification", help="Print the protocol, proof, examples, and limitations")
    arguments = list(sys.argv[1:] if argv is None else argv)
    if not arguments or arguments == ["--ui"]:
        arguments = ["ui"]
    args = parser.parse_args(arguments)
    try:
        if args.command in ("ui", "gui"):
            return launch_ui()
        elif args.command == "specification":
            print(__doc__)
        elif args.command == "self-test":
            passed = self_test()
            if args.ui:
                passed = ui_self_test() and passed
            return 0 if passed else 1
        elif args.command in ("encode", "plan"):
            value = load_cli_integer(args)
            if args.command == "plan":
                details = plan_integer(value)
            else:
                ensure_distinct_paths(args.input_file, args.output)
                details = encode_integer(value, args.output, force=args.force, max_bytes=args.max_bytes)
                details["output"] = str(Path(args.output).absolute())
            print(json.dumps(details, indent=2))
        elif args.command == "decode":
            ensure_distinct_paths(args.input, args.output)
            text = format_integer(decode_integer(args.input), args.base) + "\n"
            if args.output is None:
                sys.stdout.write(text)
            else:
                with output_file(Path(args.output), args.force) as stream:
                    stream.write(text.encode("ascii"))
        elif args.command == "verify":
            with Path(args.input).open("rb") as stream:
                _, details = _read_audio(stream)
            details["valid"] = True
            print(json.dumps(details, indent=2))
        return 0
    except BrokenPipeError:
        return 1
    except (OSError, ValueError, OverflowError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 2
    except MemoryError:
        print("error: insufficient memory for this input.", file=sys.stderr)
        return 2
    except KeyboardInterrupt:
        print("cancelled", file=sys.stderr)
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
