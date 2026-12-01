/*
 * ISO C17: enumerate fixed-length sequences over an alphabet of strings.
 * Each alphabet entry is ONE symbol, regardless of its byte length.
 * Edit alphabet[] to mix entries such as "A", "ch", and "word".
 * Entries must be nonempty, NUL-terminated strings without CR/LF bytes.
 * UTF-8 strings are emitted unchanged; symbols are never split into bytes.
 *
 * Defaults preserve the original output: 10^7 sequences in x33.txt.
 * SEQUENCE_LENGTH counts symbols, not bytes or displayed characters.
 * SYMBOL_SEPARATOR may be changed to " " or "," to expose boundaries.
 * With "", different symbol sequences can produce identical output text.
 */

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAX_SEQUENCE_LENGTH 10U
#define SEQUENCE_LENGTH 2U
#define OUTPUT_FILE "x33.txt"
#define SYMBOL_SEPARATOR " "

static const char *const alphabet[] = {
    "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"
};

#define ALPHABET_SIZE (sizeof alphabet / sizeof alphabet[0])

_Static_assert(MAX_SEQUENCE_LENGTH > 0U, "The maximum length must be positive.");
_Static_assert(ALPHABET_SIZE > 0U, "The alphabet must not be empty.");
_Static_assert(ALPHABET_SIZE <= UINT64_MAX, "The alphabet size must fit uint64_t.");

typedef struct {
    void *context;
    bool (*write_bytes)(void *context, const char *data, size_t length);
    bool (*write_character)(void *context, char character);
} OutputSink;

static bool checked_power(uint64_t base, size_t exponent, uint64_t *result)
{
    uint64_t value = UINT64_C(1);

    for (size_t position = 0U; position < exponent; ++position) {
        if (base != UINT64_C(0) && value > UINT64_MAX / base) {
            return false;
        }
        value *= base;
    }

    *result = value;
    return true;
}

static bool prepare_generation(size_t sequence_length,
                               size_t symbol_lengths[ALPHABET_SIZE],
                               uint64_t *sequence_count)
{
    if (sequence_length == 0U || sequence_length > MAX_SEQUENCE_LENGTH) {
        (void)fputs("Sequence length must be between 1 and MAX_SEQUENCE_LENGTH.\n",
                    stderr);
        return false;
    }

    for (size_t symbol = 0U; symbol < ALPHABET_SIZE; ++symbol) {
        if (alphabet[symbol] == NULL || alphabet[symbol][0] == '\0' ||
            strpbrk(alphabet[symbol], "\r\n") != NULL) {
            (void)fputs("Alphabet entries must be nonempty strings without CR/LF.\n",
                        stderr);
            return false;
        }
        symbol_lengths[symbol] = strlen(alphabet[symbol]);
    }

    if (strpbrk(SYMBOL_SEPARATOR, "\r\n") != NULL) {
        (void)fputs("The symbol separator must not contain CR/LF.\n", stderr);
        return false;
    }

    if (!checked_power((uint64_t)ALPHABET_SIZE, sequence_length, sequence_count)) {
        (void)fputs("The sequence count exceeds UINT64_MAX.\n", stderr);
        return false;
    }

    return true;
}

static bool generate_sequences(size_t sequence_length,
                               uint64_t sequence_count,
                               const size_t symbol_lengths[ALPHABET_SIZE],
                               const OutputSink *sink)
{
    size_t symbols[MAX_SEQUENCE_LENGTH];
    const uint64_t base = (uint64_t)ALPHABET_SIZE;
    const size_t separator_length = strlen(SYMBOL_SEPARATOR);

    /* prepare_generation() validates the length and alphabet before this call. */
    for (uint64_t sequence = UINT64_C(0); sequence < sequence_count; ++sequence) {
        uint64_t remaining = sequence;

        /* Decrement only after testing: no signed conversion or underflow. */
        for (size_t position = sequence_length; position > 0U; --position) {
            /* The remainder is below ALPHABET_SIZE, so it fits size_t. */
            symbols[position - 1U] = (size_t)(remaining % base);
            remaining /= base;
        }

        for (size_t position = 0U; position < sequence_length; ++position) {
            const size_t symbol = symbols[position];

            if (position > 0U && separator_length > 0U &&
                !sink->write_bytes(sink->context, SYMBOL_SEPARATOR,
                                   separator_length)) {
                return false;
            }

            /* Stream whole symbols: no fixed byte limit or temporary string. */
            if (!sink->write_bytes(sink->context, alphabet[symbol],
                                   symbol_lengths[symbol])) {
                return false;
            }
        }

        if (!sink->write_character(sink->context, '\n')) {
            return false;
        }
    }

    return true;
}

static bool file_write_bytes(void *context, const char *data, size_t length)
{
    FILE *const file = context;

    return fwrite(data, sizeof *data, length, file) == length;
}

static bool file_write_character(void *context, char character)
{
    FILE *const file = context;

    return fputc((unsigned char)character, file) != EOF;
}

int main(void)
{
    const size_t sequence_length = SEQUENCE_LENGTH;
    size_t symbol_lengths[ALPHABET_SIZE];
    uint64_t sequence_count = UINT64_C(0);

    /* Validate before opening the output, which would truncate an existing file. */
    if (!prepare_generation(sequence_length, symbol_lengths, &sequence_count)) {
        return EXIT_FAILURE;
    }

    FILE *const file = fopen(OUTPUT_FILE, "w");
    if (file == NULL) {
        perror("Error opening " OUTPUT_FILE);
        return EXIT_FAILURE;
    }

    const OutputSink sink = {
        .context = file,
        .write_bytes = file_write_bytes,
        .write_character = file_write_character
    };
    const bool generated = generate_sequences(sequence_length, sequence_count,
                                               symbol_lengths, &sink);

    /* fclose() can report a failure from flushing buffered output. Always close. */
    const bool closed = fclose(file) == 0;

    if (!generated || !closed) {
        (void)fputs("Error writing or closing " OUTPUT_FILE ".\n", stderr);
        return EXIT_FAILURE;
    }

    return EXIT_SUCCESS;
}
