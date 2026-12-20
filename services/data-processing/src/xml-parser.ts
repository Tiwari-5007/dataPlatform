import {XMLParser, XMLValidator} from 'fast-xml-parser';
import {readFile} from 'fs/promises';

export type ParsedXml = Record<string, unknown>;

export interface XmlParserOptions {
    ignoreAttributes?: boolean;
    attributeNamePrefix?: string;
    textNodeName?: string;
    parseTagValue?: boolean;
    trimValues?: boolean;
    numberParseOptions?: {
        skipLike?: RegExp;
    };
}

export class XmlFileParser {
    private readonly parser: XMLParser;

    constructor(options: XmlParserOptions = {}) {
        this.parser = new XMLParser({
            ignoreAttributes: options.ignoreAttributes ?? true,
            attributeNamePrefix: options.attributeNamePrefix ?? '@_',
            textNodeName: options.textNodeName ?? '#text',
            parseTagValue: options.parseTagValue ?? true,
            trimValues: options.trimValues ?? true,
            numberParseOptions: {
                // Skip number parsing if the string contains a decimal point
                skipLike: options.numberParseOptions?.skipLike ?? /^-?[0-9]+\.[0-9]+$/,
                hex: true,
                leadingZeros: true
            }
        });
    }

    async parseFile(filePath: string): Promise<ParsedXml> {
        if(!filePath || filePath.trim() === '') {
            throw new Error('File path is empty or undefined');
        }
        const xmlContent = await readFile(filePath, 'utf-8');
        return this.parseString(xmlContent);
    }

    async parseString(xmlString: string): Promise<ParsedXml> {
        if(!xmlString || xmlString.trim() === '') {
            throw new Error('XML string is empty or undefined');
        }

        const validationResult = XMLValidator.validate(xmlString);
        if(validationResult !== true) {
            throw new Error(`Invalid XML string: ${validationResult.err.msg}`);
        }

        const parsedData = this.parser.parse(xmlString);

        if(typeof parsedData !== 'object' || parsedData === null || Array.isArray(parsedData)) {
            throw new Error('Failed to parse XML string');
        }

        return parsedData as ParsedXml;
    }
}