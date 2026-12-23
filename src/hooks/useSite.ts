import { isBackgroundStyle } from '../lib/backgroundTreatment';
import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchSite, previewSnapshot, type SiteMetadata } from '../lib/api';

/**
 * Fetch site metadata — blueprint, navigation, locale, and site name.
 *
 * One request per session, shared by every component that calls this hook.
 * Cached longer than page content because design and navigation change rarely.
 */
export function useSite() {
    const queryClient = useQueryClient();
    const query = useQuery({
        queryKey: ['site'],
        queryFn: fetchSite,
        initialData: previewSnapshot?.site,
        enabled: !previewSnapshot,
        retry: 2,
        retryDelay: 1000,
        staleTime: 15 * 60 * 1000,
    });

    useEffect(() => {
        if (!previewSnapshot) return;
        const handleMessage = (event: MessageEvent) => {
            if (event.source !== window.parent || event.data?.type !== 'popcorn-preview-background-treatment') return;
            const { sectionRef, backgroundTreatment } = event.data;
            if (typeof sectionRef !== 'string' || !sectionRef ||
                !isBackgroundStyle(backgroundTreatment)) return;
            queryClient.setQueryData<SiteMetadata>(['site'], site => {
                if (!site) return site;
                const sections = site.blueprint?.sections || [];
                const updated = sections.some(section => section.ref === sectionRef)
                    ? sections.map(section => section.ref === sectionRef ? { ...section, backgroundTreatment } : section)
                    : [...sections, { ref: sectionRef, backgroundTreatment }];
                return { ...site, blueprint: { ...site.blueprint, sections: updated } };
            });
        };
        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, [queryClient]);

    return {
        ...query,
        site: query.data,
        blueprint: query.data?.blueprint,
        navigation: query.data?.navigation ?? [],
    };
}
