/**
 * Tests for the embed allowlist. Embed URLs come from scraped third-party
 * sites, so the reject matrix matters as much as the allow matrix.
 */
import { describe, it, expect } from 'vitest';
import { resolveEmbed } from './embeds';

describe('resolveEmbed — allowed providers', () => {
    it.each([
        ['https://www.youtube.com/embed/dQw4w9WgXcQ', 'youtube', '16:9'],
        ['https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', 'youtube', '16:9'],
        ['https://player.vimeo.com/video/123456789', 'vimeo', '16:9'],
        ['https://www.google.com/maps/embed?pb=!1m18!1m12', 'google-maps', '4:3'],
        ['https://maps.google.com/maps?q=Sydney&output=embed', 'google-maps', '4:3'],
        ['https://docs.google.com/forms/d/e/1FAIpQLSabc/viewform?embedded=true', 'google-forms', 'tall'],
        ['https://calendly.com/some-business/30min', 'calendly', 'tall'],
        ['https://form.typeform.com/to/AbC123', 'typeform', 'tall'],
        ['https://tally.so/embed/nGxyz', 'tally', 'tall'],
        ['https://form.jotform.com/123456789', 'jotform', 'tall'],
        ['https://open.spotify.com/embed/playlist/37i9dQZF1DX', 'spotify', '16:9'],
        ['https://w.soundcloud.com/player/?url=https%3A%2F%2Fapi.soundcloud.com%2Ftracks%2F1', 'soundcloud', '16:9'],
        ['https://www.loom.com/embed/0123456789abcdef', 'loom', '16:9'],
        ['https://fast.wistia.net/embed/iframe/abc123', 'wistia', '16:9'],
        ['https://www.opentable.com.au/widget/reservation/loader?rid=1', 'opentable', 'tall'],
        ['https://www.opentable.com/widget/reservation/loader?rid=1', 'opentable', 'tall'],
        ['https://airtable.com/embed/shrAbc123', 'airtable', 'tall'],
        ['https://view.genially.com/5f8a1b2c', 'genially', '16:9'],
    ])('%s', (url, provider, aspect) => {
        expect(resolveEmbed(url)).toEqual({ src: new URL(url).href, provider, aspect });
    });

    it('accepts surrounding whitespace and an explicit default port', () => {
        expect(resolveEmbed('  https://www.youtube.com:443/embed/dQw4w9WgXcQ  ')?.src)
            .toBe('https://www.youtube.com/embed/dQw4w9WgXcQ');
    });
});

describe('resolveEmbed — URL conversion', () => {
    it.each([
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s',
        'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
        'https://youtu.be/dQw4w9WgXcQ?si=abc',
        'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    ])('turns %s into the YouTube embed form', (url) => {
        expect(resolveEmbed(url)).toEqual({
            src: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
            provider: 'youtube',
            aspect: '16:9',
        });
    });

    it('turns a Vimeo page URL into the player URL, keeping the privacy hash', () => {
        expect(resolveEmbed('https://vimeo.com/123456789')?.src).toBe('https://player.vimeo.com/video/123456789');
        expect(resolveEmbed('https://vimeo.com/123456789/abcdef1234')?.src)
            .toBe('https://player.vimeo.com/video/123456789?h=abcdef1234');
    });

    it('does not embed YouTube pages that are not videos', () => {
        expect(resolveEmbed('https://www.youtube.com/@somechannel')).toBeNull();
        expect(resolveEmbed('https://www.youtube.com/watch')).toBeNull();
        expect(resolveEmbed('https://www.youtube.com/watch?v=" onload="alert(1)')).toBeNull();
    });
});

describe('resolveEmbed — aspect', () => {
    it('honours a valid hint and ignores an invalid one', () => {
        const url = 'https://www.youtube.com/embed/dQw4w9WgXcQ';
        expect(resolveEmbed(url, { aspect: '4:3' })?.aspect).toBe('4:3');
        expect(resolveEmbed(url, { aspect: '1:1' })?.aspect).toBe('1:1');
        expect(resolveEmbed(url, { aspect: 'tall' })?.aspect).toBe('tall');
        expect(resolveEmbed(url, { aspect: '21:9' })?.aspect).toBe('16:9');
        expect(resolveEmbed(url, { aspect: undefined })?.aspect).toBe('16:9');
    });

    it('derives the provider from the host, not from the hint', () => {
        expect(resolveEmbed('https://www.youtube.com/embed/dQw4w9WgXcQ', { provider: 'calendly' })?.provider)
            .toBe('youtube');
        expect(resolveEmbed('https://evil.example/embed/x', { provider: 'youtube' })).toBeNull();
    });
});

describe('resolveEmbed — rejected input', () => {
    it.each([
        ['userinfo that hides the real host', 'https://www.youtube.com@evil.example/embed/dQw4w9WgXcQ'],
        ['credentials on an allowed host', 'https://user:pass@www.youtube.com/embed/dQw4w9WgXcQ'],
        ['allowed host as a subdomain of another site', 'https://youtube.com.evil.example/embed/dQw4w9WgXcQ'],
        ['allowed name as a suffix of another host', 'https://evilyoutube.com/embed/dQw4w9WgXcQ'],
        ['allowed name as a prefix of another host', 'https://youtube-nocookie.com.evil.example/embed/x'],
        ['an allowed brand on an unlisted TLD', 'https://www.opentable.com.evil.example/widget/reservation/loader?rid=1'],
        ['a trailing-dot host', 'https://www.youtube.com./embed/dQw4w9WgXcQ'],
        ['a non-default port', 'https://www.youtube.com:8443/embed/dQw4w9WgXcQ'],
        ['http', 'http://www.youtube.com/embed/dQw4w9WgXcQ'],
        ['a protocol-relative URL', '//www.youtube.com/embed/dQw4w9WgXcQ'],
        ['javascript:', 'javascript:alert(document.domain)'],
        ['a javascript: URL with an allowed host in it', 'javascript://www.youtube.com/embed/x%0Aalert(1)'],
        ['data:', 'data:text/html,<script>alert(1)</script>'],
        ['blob:', 'blob:https://www.youtube.com/abc'],
        ['Instagram', 'https://www.instagram.com/p/abc123/embed'],
        ['an allowed host outside its embed path', 'https://www.google.com/search?q=embed'],
        ['Google Docs that are not forms', 'https://docs.google.com/document/d/abc/edit'],
        ['YouTube outside /embed', 'https://www.youtube.com/results?search_query=x'],
        ['an unknown host', 'https://example.com/embed/abc'],
        ['unparsable text', 'not a url'],
        ['an empty string', ''],
        ['whitespace', '   '],
        ['an absurdly long URL', `https://www.youtube.com/embed/${'a'.repeat(5000)}`],
    ])('rejects %s', (_label, url) => {
        expect(resolveEmbed(url)).toBeNull();
    });

    it.each([null, undefined, 42, true, {}, [], ['https://www.youtube.com/embed/dQw4w9WgXcQ']])(
        'rejects non-string input %j',
        (value) => {
            expect(resolveEmbed(value)).toBeNull();
        },
    );
});
