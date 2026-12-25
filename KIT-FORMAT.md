# Studio 79 drum kit file, version 1

A `.s79kit` is a single binary file. It stores the original, unmodified sample bytes. The audio payload has no additional compression or padding.

| Offset in bytes | Length | Contents |
| --- | --- | --- |
| 0 | 8 | ASCII version tag `S79KIT01` |
| 8 | 4 | Length of the JSON directory in bytes, unsigned little-endian |
| 12 | 32 | SHA-256 digest of the UTF-8 directory bytes |
| 44 | Variable | UTF-8 JSON directory, up to 65,536 bytes |
| After directory | Variable | Audio for each populated row in row order |

## Directory

* `name` is the human-readable kit name, up to 48 UTF-16 code units.
* `samples` contains 13 entries. Each is either `null` for an empty slot or an object with the original file name `name`, the exact byte length `size` and a lowercase hexadecimal `sha256` digest of the audio file. A null entry contributes zero payload bytes.
* `slots` contains 13 objects, even when a sound is absent. Each stores `level` from 0 to 1, `tune` as an integer between −24 and 24 semitones, and `pan` from −1 to 1.
* `controls` contains `drumLevel` from 0 to 1, the Boolean `drumMute` and the integer draw `velocity` from 1 to 127. The listener can keep their own controls on import.

The file lists the rows from the bottom of the drum grid to the top. The row order is kick, snare, closed hat, half hat, open hat, crash, ride, bell, high tom, mid tom, low tom, auxiliary 1 and auxiliary 2. Dust ’79 puts a clap and a rim click in the auxiliary rows.

A reader checks the version, byte counts, directory and sample digests, valid control ranges and audio decoding before adding the kit to the library. Digests help detect accidental damage. They do not establish who created a kit.

Studio 79 never needs the sender’s browser database, original file paths, song or tape to import a file.
