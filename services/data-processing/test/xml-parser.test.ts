import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { XMLParser } from 'fast-xml-parser';
import { XmlFileParser } from '../src/xml-parser.js';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';

const SAMPLE_ORDERS_XML = `
  <Orders>
    <Order id="1">
      <Customer>John Doe</Customer>
      <Total>100.00</Total>
    </Order>
    <Order id="2">
      <Customer>Jane Smith</Customer>
      <Total>200.00</Total>
    </Order>
  </Orders>
`;

const EXPECTED_ORDERS = {
    Orders: {
        Order: [
            { '@_id': '1', Customer: 'John Doe', Total: '100.00' },
            { '@_id': '2', Customer: 'Jane Smith', Total: '200.00' },
        ],
    },
};

describe('XmlFileParser', () => {
    let parser: XmlFileParser;

    beforeEach(() => {
        parser = new XmlFileParser({
            ignoreAttributes: false,
            attributeNamePrefix: '@_',
            textNodeName: '#text',
            parseTagValue: true,
            trimValues: true,
        });
    });

    describe('constructor', () => {
        it('uses default options when none are provided', async () => {
            const defaultParser = new XmlFileParser();
            const result = await defaultParser.parseString(
                '<Order id="1"><Total>100.00</Total></Order>'
            );

            expect(result).toEqual({
                Order: { Total: '100.00' },
            });
        });
    });

    describe('parseString', () => {
        it('parses valid XML with preserved decimal strings', async () => {
            const result = await parser.parseString(SAMPLE_ORDERS_XML);
            expect(result).toEqual(EXPECTED_ORDERS);
        });

        it.each([
            ['empty string', ''],
            ['whitespace-only string', '   \n\t  '],
        ])('throws an error for %s', async (_, input) => {
            await expect(parser.parseString(input)).rejects.toThrow(
                'XML string is empty or undefined'
            );
        });

        it.each([
            ['unclosed tag', '<Orders><Order id="1"></Order></Orders'],
            ['plain text', 'This is not XML'],
        ])('throws validation error for %s', async (_, invalidXml) => {
            await expect(parser.parseString(invalidXml)).rejects.toThrow(
                /Invalid XML string/
            );
        });

        it.each([
            ['a string', ''],
            ['null', null],
            ['an array', []],
        ])('throws when parser returns %s', async (_, parsedData) => {
            const parseSpy = vi
                .spyOn(XMLParser.prototype, 'parse')
                .mockReturnValue(parsedData);

            await expect(
                parser.parseString('<Order></Order>')
            ).rejects.toThrow('Failed to parse XML string');

            parseSpy.mockRestore();
        });
    });

    describe('parseFile', () => {
        let tempDir: string;

        beforeEach(async () => {
            tempDir = await mkdtemp(path.join(tmpdir(), 'xml-parser-'));
        });

        afterEach(async () => {
            await rm(tempDir, { recursive: true, force: true });
        });

        it('reads and parses a valid XML file', async () => {
            const filePath = path.join(tempDir, 'orders.xml');
            await writeFile(filePath, SAMPLE_ORDERS_XML);

            const result = await parser.parseFile(filePath);
            expect(result).toEqual(EXPECTED_ORDERS);
        });

        it.each(['', '   '])('throws an error for empty path "%s"', async (badPath) => {
            await expect(parser.parseFile(badPath)).rejects.toThrow(
                'File path is empty or undefined'
            );
        });

        it('throws an error when the file does not exist', async () => {
            const missingPath = path.join(tempDir, 'missing.xml');
            await expect(parser.parseFile(missingPath)).rejects.toThrow(/ENOENT/);
        });
    });
});
