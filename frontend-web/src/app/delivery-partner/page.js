import { CheckCircle2, Smartphone } from 'lucide-react';
import { getSite, seoFor } from '@/lib/server';
import { img } from '@/lib/format';
import { Icon } from '@/components/ui';
import { Stats } from '@/components/Sections';
import { PartnerForm } from '@/components/EnquiryForm';
import FaqList from '@/components/Faq';

export async function generateMetadata() {
  const site = await getSite();
  return { title: site.partner?.title || 'Become a delivery partner', description: site.partner?.subtitle, ...(await seoFor('/delivery-partner')) };
}

export default async function DeliveryPartner() {
  const site = await getSite();
  const p = site.partner || {};
  return (
    <div>
      <section className="relative overflow-hidden bg-brand-900 text-white">
        {img(p.image) && <img src={img(p.image)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
        <div className="container-x relative grid gap-10 py-14 lg:grid-cols-[1fr_460px] lg:py-20">
          <div className="flex flex-col justify-center">
            {p.earningsText && <span className="mb-4 w-max rounded-full bg-amber-400 px-4 py-1.5 text-sm font-bold text-stone-900">{p.earningsText}</span>}
            <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">{p.title}</h1>
            <p className="mt-4 max-w-xl text-lg text-brand-100">{p.subtitle}</p>
            {p.requirements?.length > 0 && <ul className="mt-8 grid gap-2 sm:grid-cols-2">{p.requirements.map((r) => <li key={r} className="flex items-center gap-2 text-sm"><CheckCircle2 className="h-4 w-4 shrink-0 text-amber-300" />{r}</li>)}</ul>}
          </div>
          <div id="apply" className="rounded-3xl bg-white p-6 text-stone-900 shadow-2xl sm:p-8"><h2 className="mb-1 text-2xl font-bold">Apply in 2 minutes</h2><p className="mb-6 text-sm text-stone-500">Free joining · No fees ever</p><PartnerForm cities={p.cities} vehicleTypes={p.vehicleTypes} /></div>
        </div>
      </section>

     
{p.benefits?.length > 0 && (
  <section className="relative overflow-hidden bg-white py-16 sm:py-20">
    <div className="container-x relative">

      {/* Section Heading */}
      <div className="mx-auto mb-12 max-w-2xl text-center">
        <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand-50 px-4 py-2 text-xs font-bold uppercase tracking-wider text-brand-700">
          <Icon name="heart-handshake" />
          Partner benefits
        </span>

        <h2 className="h-section">
          More than just a delivery job.
          <span className="block text-brand-700">
            A better way to earn.
          </span>
        </h2>

        <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-stone-500 sm:text-base">
          Enjoy flexible working hours, reliable weekly earnings and
          the support you need to grow with Shimla Orchards.
        </p>
      </div>

      {/* Benefits Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {p.benefits.map((b, i) => (
          <div
            key={i}
            className="group relative overflow-hidden rounded-2xl border border-stone-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-xl hover:shadow-brand-900/5"
          >
            {/* Top Accent */}
            <div className="absolute left-0 top-0 h-1 w-0 bg-brand-600 transition-all duration-300 group-hover:w-full" />

            {/* Icon */}
            <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 transition-all duration-300 group-hover:bg-brand-700 group-hover:text-white">
              <Icon name={b.icon} className="h-6 w-6" />
            </div>

            {/* Content */}
            <h3 className="text-base font-bold tracking-tight text-stone-900">
              {b.title}
            </h3>

            <p className="mt-2 text-sm leading-6 text-stone-500">
              {b.text}
            </p>

            {/* Bottom Indicator */}
            <div className="mt-5 flex items-center gap-2 text-xs font-semibold text-brand-700">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
              Partner advantage
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Trust Message */}
      <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-2xl bg-brand-50 px-6 py-5 sm:flex-row sm:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm">
            <Icon name="bike" className="h-5 w-5" />
          </div>
          <div>
            <p className="font-bold text-stone-900">
              Ready to ride with us?
            </p>
            <p className="mt-0.5 text-xs text-stone-500">
              Join Shimla Orchards and start earning.
            </p>
          </div>
        </div>

        <a
          href="#partner-application"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-800 sm:w-auto"
        >
          Apply as a partner
          <Icon name="arrow-right" className="h-4 w-4" />
        </a>
      </div>

    </div>
  </section>
)}



{site.stats?.length > 0 && (
  <section className="relative isolate overflow-hidden bg-[#153F27] py-14 sm:py-20">

    {/* Background Decoration */}
    <div className="pointer-events-none absolute -right-32 -top-32 h-80 w-80 rounded-full bg-green-400/10 blur-3xl" />
    <div className="pointer-events-none absolute -bottom-32 -left-32 h-80 w-80 rounded-full bg-lime-300/10 blur-3xl" />

    <div className="container-x relative">

      {/* Section Heading */}
      <div className="mb-10 text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold text-lime-300">
          <Icon name="trending-up" className="h-4 w-4" />
          Growing together
        </span>

        <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
          Your hard work. <span className="text-lime-300">Your rewards.</span>
        </h2>

        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-white/65 sm:text-base">
          We believe in rewarding our delivery partners with reliable
          earnings, flexibility and the support they deserve.
        </p>
      </div>

      {/* Statistics */}
      <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-3 shadow-2xl shadow-black/10 sm:p-5">
        <Stats stats={site.stats} dark />
      </div>

      {/* Bottom Trust Line */}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs font-medium text-white/70">
        <span className="flex items-center gap-2">
          <Icon name="shield-check" className="h-4 w-4 text-lime-300" />
          Partner-first approach
        </span>

        <span className="flex items-center gap-2">
          <Icon name="wallet" className="h-4 w-4 text-lime-300" />
          Transparent earnings
        </span>

        <span className="flex items-center gap-2">
          <Icon name="clock" className="h-4 w-4 text-lime-300" />
          Flexible working
        </span>
      </div>

    </div>
  </section>
)}


{p.steps?.length > 0 && (
  <section className="relative overflow-hidden bg-stone-50 py-16 sm:py-20">
    <div className="container-x">

      {/* Heading */}
      <div className="mx-auto mb-14 max-w-2xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-green-50 px-4 py-2 text-xs font-bold uppercase tracking-wider text-brand-700">
          <Icon name="route" className="h-4 w-4" />
          Simple onboarding
        </span>

        <h2 className="h-section mt-4">
          Start delivering in
          <span className="text-brand-700"> 4 easy steps</span>
        </h2>

        <p className="mt-4 text-sm leading-6 text-stone-500 sm:text-base">
          Getting started with Shimla Orchards is simple.
          Follow these steps and begin your delivery journey.
        </p>
      </div>

      {/* Steps */}
      <ol className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {p.steps.map((s, i) => {
          const icons = [
            'clipboard-list',
            'phone-call',
            'graduation-cap',
            'bike',
          ];

          return (
            <li
              key={i}
              className="group relative rounded-3xl border border-stone-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-green-200 hover:shadow-xl hover:shadow-green-900/5"
            >
              {/* Step Number */}
              <div className="mb-7 flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 transition-all group-hover:bg-brand-700 group-hover:text-white">
                  <Icon name={icons[i % icons.length]} className="h-6 w-6" />
                </span>

                <span className="text-3xl font-black tracking-tight text-stone-100 transition-colors group-hover:text-green-100">
                  0{i + 1}
                </span>
              </div>

              {/* Content */}
              <h3 className="text-base font-bold text-stone-900">
                {s}
              </h3>

              <p className="mt-2 text-sm leading-6 text-stone-500">
                {[
                  'Submit your details through our simple application form.',
                  'Our team will contact you and verify your documents.',
                  'Complete a short onboarding and delivery training.',
                  'Get ready to accept orders and start earning.',
                ][i] || 'Complete this step and move closer to becoming a delivery partner.'}
              </p>

              {/* Bottom */}
              <div className="mt-6 flex items-center gap-2 text-xs font-bold text-brand-700">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />
                Step {i + 1}
              </div>
            </li>
          );
        })}
      </ol>

      {/* CTA */}
      <div className="mt-12 overflow-hidden rounded-3xl bg-[#17452B] px-6 py-8 text-center sm:px-10 sm:py-10">
        <div className="mx-auto max-w-xl">
          <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-lime-300">
            <Icon name="bike" className="h-6 w-6" />
          </span>

          <h3 className="text-xl font-extrabold text-white sm:text-2xl">
            Your delivery journey starts here!
          </h3>

          <p className="mt-2 text-sm text-white/65">
            Join Shimla Orchards and become part of our growing delivery team.
          </p>

          <a
            href="#apply"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-lime-400 px-7 py-3.5 text-sm font-bold text-green-950 transition hover:bg-lime-300"
          >
            Apply now
            <Icon name="arrow-right" className="h-4 w-4" />
          </a>

          <p className="mt-4 text-xs text-white/50">
            Simple application · Friendly onboarding
          </p>
        </div>
      </div>

    </div>
  </section>
)}


      {(site.apps?.android || site.apps?.ios) && (
        <section className="container-x pb-4"><div className="flex flex-col items-center gap-4 rounded-3xl bg-cream p-8 text-center sm:flex-row sm:text-left"><Smartphone className="h-10 w-10 text-brand-700" /><p className="flex-1 text-stone-700">Already onboarded? Download the partner app from your onboarding SMS to start taking orders.</p></div></section>)}

      {p.faq?.length > 0 && <section className="section"><div className="container-x max-w-3xl"><h2 className="h-section mb-6 text-center">Partner FAQs</h2><FaqList items={p.faq} /></div></section>}
    </div>
  );
}
