type Props = {
    label: string;
    value: string;
    note?: string;
};

export default function StatCard({label,value,note}: Props){
    return (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-bold">{value}</p>
            {note && <p className="mt-1 text-xstext-slate-500">{note}</p>}
        </section>
    );
}