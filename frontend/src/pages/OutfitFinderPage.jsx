import { useRef, useState } from 'react';
import OutfitFinderForm from '../components/outfit/OutfitFinderForm.jsx';
import OutfitResults from '../components/outfit/OutfitResults.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import SectionHeading from '../components/ui/SectionHeading.jsx';
import useAsync from '../hooks/useAsync.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { getFieldErrors } from '../services/api.js';
import { getStyles } from '../services/catalog.service.js';
import { recommendOutfits } from '../services/outfit.service.js';
import { buildCriteria, collectProductIds, resultItems, validateBudget } from '../utils/outfitUtils.js';

const INITIAL = { budget: '', need: 'OUTFIT', styleId: '', occasion: '', season: '', audience: '', extras: [] };
const MAX_EXCLUDED = 200;

export default function OutfitFinderPage() {
    usePageTitle('Outfit Finder');
    const styles = useAsync((signal) => getStyles(signal), []);
    const [form, setForm] = useState(INITIAL);
    const [errors, setErrors] = useState({});
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [notice, setNotice] = useState('');
    const lock = useRef(false);
    const resultsRef = useRef(null);

    const onChange = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
        setErrors((current) => ({ ...current, [name]: '' }));
    };

    const onToggleExtra = (value) =>
        setForm((current) => ({
            ...current,
            extras: current.extras.includes(value) ? current.extras.filter((extra) => extra !== value) : [...current.extras, value],
        }));

    async function search(event) {
        event?.preventDefault();
        if (lock.current) return;
        const budgetError = validateBudget(form.budget);
        if (budgetError) {
            setErrors({ budget: budgetError });
            return;
        }
        setErrors({});
        lock.current = true;
        setLoading(true);
        setError(null);
        setNotice('');
        const criteria = buildCriteria(form);
        try {
            const data = await recommendOutfits(criteria);
            setResult({ data, criteria, excluded: [] });
            requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
        } catch (failure) {
            setError({ failure, retry: 'search' });
            setErrors(getFieldErrors(failure));
        } finally {
            lock.current = false;
            setLoading(false);
        }
    }

    async function refresh() {
        if (lock.current || !result) return;
        lock.current = true;
        setRefreshing(true);
        setError(null);
        setNotice('');
        const excluded = [...new Set([...result.excluded, ...collectProductIds(result.data)])].slice(-MAX_EXCLUDED);
        try {
            const data = await recommendOutfits({ ...result.criteria, excludeProductIds: excluded });
            if (resultItems(data).length > 0) {
                setResult({ data, criteria: result.criteria, excluded });
            } else {
                setNotice('There are no other suggestions for these criteria. Your current results are still shown.');
                setResult({ ...result, excluded: [] });
            }
        } catch (failure) {
            setError({ failure, retry: 'refresh' });
        } finally {
            lock.current = false;
            setRefreshing(false);
        }
    }

    const updateOutfit = (index, outfit) =>
        setResult((current) => ({
            ...current,
            data: { ...current.data, outfits: current.data.outfits.map((entry, position) => (position === index ? outfit : entry)) },
        }));

    const useBudget = (amount) => {
        setForm((current) => ({ ...current, budget: String(amount) }));
        setErrors({});
    };

    return (
        <section className="container page-section">
            <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Outfit Finder' }]} />
            <SectionHeading as="h1" eyebrow="Style Assistant" title="Outfit" outline="finder" />
            <p className="finder__intro">
                Tell us your budget and, if you like, a style, occasion, season or audience. We assemble outfits from products that are in stock right now and fit your budget. Style is a preference that ranks matching pieces first; the other options narrow the results.
            </p>

            <div className="finder">
                <aside className="finder__side" aria-label="Outfit criteria">
                    <OutfitFinderForm form={form} errors={errors} styles={styles} onChange={onChange} onToggleExtra={onToggleExtra} onSubmit={search} loading={loading} />
                </aside>

                <div className="finder__results" ref={resultsRef}>
                    {error && <ErrorState title="We could not build your outfits" message={error.failure.message} onRetry={error.retry === 'refresh' ? refresh : search} />}
                    {loading && <LoadingState label="Styling your outfits…" />}
                    {!loading && result && (
                        <OutfitResults result={result} refreshing={refreshing} notice={notice} onRefresh={refresh} onUpdate={updateOutfit} onUseBudget={useBudget} />
                    )}
                    {!loading && !result && !error && (
                        <div className="finder__placeholder">
                            <p className="display text-outline" aria-hidden="true">Style</p>
                            <p>Your outfits will appear here.</p>
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}