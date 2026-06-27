import clsx from 'clsx';
import {useRef} from 'react';
import useScroll from 'react-use/esm/useScroll';
import {
  flattenConnection,
  CartForm,
  Image,
  Money,
  useOptimisticData,
  OptimisticInput,
  type CartReturn,
} from '@shopify/hydrogen';
import type {
  Cart as CartType,
  CartCost,
  CartLine,
  CartLineUpdateInput,
} from '@shopify/hydrogen/storefront-api-types';

import {Link} from '~/components/Link';
import {IconRemove} from '~/components/Icon';
import {FeaturedProducts} from '~/components/FeaturedProducts';

type Layouts = 'page' | 'drawer';

/* ─────────────────────────────────────────
   ENTRY POINT
───────────────────────────────────────── */
export function Cart({
  layout,
  onClose,
  cart,
}: {
  layout: Layouts;
  onClose?: () => void;
  cart: CartReturn | null;
}) {
  const linesCount = Boolean(cart?.lines?.edges?.length || 0);

  return (
    <>
      <CartEmpty hidden={linesCount} onClose={onClose} layout={layout} />
      <CartDetails cart={cart} layout={layout} />
    </>
  );
}

/* ─────────────────────────────────────────
   CART DETAILS CONTAINER
───────────────────────────────────────── */
export function CartDetails({
  layout,
  cart,
}: {
  layout: Layouts;
  cart: CartType | null;
}) {
  const cartHasItems = !!cart && cart.totalQuantity > 0;

  const container = {
    drawer: 'grid grid-cols-1 h-screen-no-nav grid-rows-[1fr_auto]',
    page: 'w-full pb-12 grid md:grid-cols-2 md:items-start gap-8 lg:gap-12',
  };

  return (
    <div className={container[layout]}>
      <CartLines lines={cart?.lines} layout={layout} />
      {cartHasItems && (
        <CartSummary cost={cart.cost} layout={layout}>
          <CartDiscounts discountCodes={cart.discountCodes} />
          <CartCheckoutActions checkoutUrl={cart.checkoutUrl} />
        </CartSummary>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────
   LINES LIST
───────────────────────────────────────── */
function CartLines({
  layout = 'drawer',
  lines: cartLines,
}: {
  layout: Layouts;
  lines: CartType['lines'] | undefined;
}) {
  const currentLines = cartLines ? flattenConnection(cartLines) : [];
  const scrollRef = useRef(null);
  const {y} = useScroll(scrollRef);

  return (
    <section
      ref={scrollRef}
      aria-labelledby="cart-contents"
      className={clsx(
        layout === 'drawer'
          ? 'overflow-auto px-4 py-4 space-y-3'
          : 'flex-grow',
        y > 0 ? 'border-t border-white/10' : '',
      )}
    >
      <ul className="space-y-3">
        {currentLines.map((line) => (
          <CartLineItem key={line.id} line={line as CartLine} layout={layout} />
        ))}
      </ul>
    </section>
  );
}

/* ─────────────────────────────────────────
   SINGLE LINE ITEM  ← el bloque principal
───────────────────────────────────────── */
type OptimisticData = {action?: string; quantity?: number};

function CartLineItem({
  line,
  layout,
}: {
  line: CartLine;
  layout: Layouts;
}) {
  const optimisticData = useOptimisticData<OptimisticData>(line?.id);

  if (!line?.id) return null;
  const {id, quantity, merchandise} = line;
  if (typeof quantity === 'undefined' || !merchandise?.product) return null;

  const isDrawer = layout === 'drawer';

  return (
    <li
      key={id}
      style={{display: optimisticData?.action === 'remove' ? 'none' : 'flex'}}
      className={clsx(
        'flex gap-3 rounded-2xl p-3 transition-all duration-200',
        isDrawer ? 'bg-white/5 hover:bg-white/8' : 'border border-white/10 rounded-2xl p-4',
      )}
    >
      {/* Imagen */}
      {merchandise.image && (
        <Link
          to={`/products/${merchandise.product.handle}`}
          className="shrink-0"
        >
          <Image
            width={80}
            height={80}
            data={merchandise.image}
            className="w-20 h-20 object-cover rounded-xl"
            alt={merchandise.title}
          />
        </Link>
      )}

      {/* Info */}
      <div className="flex-1 flex flex-col justify-between min-w-0">
        <div>
          {/* Nombre */}
          <Link
            to={`/products/${merchandise.product.handle}`}
            className="block text-white text-xs font-medium leading-snug line-clamp-2 hover:text-[#C9A84C] transition-colors"
          >
            {merchandise.product.title}
          </Link>

          {/* Opciones (talla, color, etc.) */}
          {(merchandise.selectedOptions || []).filter(o => o.value !== 'Default Title').map((option) => (
            <p key={option.name} className="text-white/40 text-[11px] mt-0.5">
              {option.name}: {option.value}
            </p>
          ))}
        </div>

        {/* Cantidad + precio */}
        <div className="flex items-center justify-between mt-2">
          <CartLineQuantityAdjust line={line} />
          <span className="text-[#C9A84C] font-bold text-sm">
            <CartLinePrice line={line} as="span" />
          </span>
        </div>
      </div>

      {/* Eliminar */}
      <div className="shrink-0">
        <ItemRemoveButton lineId={id} />
      </div>
    </li>
  );
}

/* ─────────────────────────────────────────
   CONTROLES DE CANTIDAD
───────────────────────────────────────── */
function CartLineQuantityAdjust({line}: {line: CartLine}) {
  const optimisticId = line?.id;
  const optimisticData = useOptimisticData<OptimisticData>(optimisticId);

  if (!line || typeof line?.quantity === 'undefined') return null;

  const optimisticQuantity = optimisticData?.quantity || line.quantity;
  const {id: lineId} = line;
  const prevQuantity = Number(Math.max(0, optimisticQuantity - 1).toFixed(0));
  const nextQuantity = Number((optimisticQuantity + 1).toFixed(0));

  return (
    <div className="flex items-center gap-1 bg-white/10 rounded-full px-1 py-0.5">
      <UpdateCartButton lines={[{id: lineId, quantity: prevQuantity}]}>
        <button
          name="decrease-quantity"
          aria-label="Disminuir cantidad"
          disabled={optimisticQuantity <= 1}
          className="w-6 h-6 flex items-center justify-center text-white/60 hover:text-white disabled:opacity-30 transition-colors text-base leading-none"
        >
          −
          <OptimisticInput id={optimisticId} data={{quantity: prevQuantity}} />
        </button>
      </UpdateCartButton>

      <span className="text-white text-xs font-bold w-4 text-center">
        {optimisticQuantity}
      </span>

      <UpdateCartButton lines={[{id: lineId, quantity: nextQuantity}]}>
        <button
          name="increase-quantity"
          aria-label="Aumentar cantidad"
          className="w-6 h-6 flex items-center justify-center text-white/60 hover:text-white transition-colors text-base leading-none"
        >
          +
          <OptimisticInput id={optimisticId} data={{quantity: nextQuantity}} />
        </button>
      </UpdateCartButton>
    </div>
  );
}

/* ─────────────────────────────────────────
   BOTÓN ELIMINAR
───────────────────────────────────────── */
function ItemRemoveButton({lineId}: {lineId: CartLine['id']}) {
  return (
    <CartForm
      route="/cart"
      action={CartForm.ACTIONS.LinesRemove}
      inputs={{lineIds: [lineId]}}
    >
      <button
        type="submit"
        aria-label="Eliminar producto"
        className="w-7 h-7 flex items-center justify-center rounded-full text-white/30 hover:text-red-400 hover:bg-white/10 transition-all duration-200"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </button>
      <OptimisticInput id={lineId} data={{action: 'remove'}} />
    </CartForm>
  );
}

/* ─────────────────────────────────────────
   UPDATE CART HELPER
───────────────────────────────────────── */
function UpdateCartButton({
  children,
  lines,
}: {
  children: React.ReactNode;
  lines: CartLineUpdateInput[];
}) {
  return (
    <CartForm
      route="/cart"
      action={CartForm.ACTIONS.LinesUpdate}
      inputs={{lines}}
    >
      {children}
    </CartForm>
  );
}

/* ─────────────────────────────────────────
   PRECIO POR LÍNEA
───────────────────────────────────────── */
function CartLinePrice({
  line,
  priceType = 'regular',
  ...passthroughProps
}: {
  line: CartLine;
  priceType?: 'regular' | 'compareAt';
  [key: string]: any;
}) {
  if (!line?.cost?.amountPerQuantity || !line?.cost?.totalAmount) return null;

  const moneyV2 =
    priceType === 'regular'
      ? line.cost.totalAmount
      : line.cost.compareAtAmountPerQuantity;

  if (moneyV2 == null) return null;

  return <Money withoutTrailingZeros {...passthroughProps} data={moneyV2} />;
}

/* ─────────────────────────────────────────
   DESCUENTOS
───────────────────────────────────────── */
function CartDiscounts({
  discountCodes,
}: {
  discountCodes: CartType['discountCodes'];
}) {
  const codes: string[] =
    discountCodes
      ?.filter((d) => d.applicable)
      ?.map(({code}) => code) || [];

  return (
    <div className="space-y-3">
      {/* Código aplicado */}
      {codes.length > 0 && (
        <div className="flex items-center justify-between bg-[#C9A84C]/10 border border-[#C9A84C]/30 rounded-xl px-4 py-2">
          <span className="text-[#C9A84C] text-xs font-medium uppercase tracking-widest">
            {codes.join(', ')}
          </span>
          <UpdateDiscountForm>
            <button className="text-white/40 hover:text-red-400 transition-colors text-xs">
              Quitar
            </button>
          </UpdateDiscountForm>
        </div>
      )}

      {/* Input para cupón */}
      <UpdateDiscountForm discountCodes={codes}>
        <div className="flex gap-2">
          <input
            type="text"
            name="discountCode"
            placeholder="Código de descuento"
            className="flex-1 bg-white/5 border border-white/10 rounded-full px-4 py-2 text-white text-xs placeholder-white/30 focus:outline-none focus:border-[#C9A84C]/50 transition-colors"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-white/10 hover:bg-[#C9A84C]/20 border border-white/10 hover:border-[#C9A84C]/40 text-white text-xs rounded-full transition-all duration-200 whitespace-nowrap"
          >
            Aplicar
          </button>
        </div>
      </UpdateDiscountForm>
    </div>
  );
}

function UpdateDiscountForm({
  discountCodes,
  children,
}: {
  discountCodes?: string[];
  children: React.ReactNode;
}) {
  return (
    <CartForm
      route="/cart"
      action={CartForm.ACTIONS.DiscountCodesUpdate}
      inputs={{discountCodes: discountCodes || []}}
    >
      {children}
    </CartForm>
  );
}

/* ─────────────────────────────────────────
   RESUMEN + CHECKOUT
───────────────────────────────────────── */
function CartSummary({
  cost,
  layout,
  children = null,
}: {
  children?: React.ReactNode;
  cost: CartCost;
  layout: Layouts;
}) {
  const isDrawer = layout === 'drawer';

  return (
    <section
      aria-labelledby="summary-heading"
      className={clsx(
        'space-y-4',
        isDrawer
          ? 'border-t border-white/10 px-4 py-5'
          : 'sticky top-nav p-6 bg-white/5 rounded-2xl border border-white/10',
      )}
    >
      <h2 id="summary-heading" className="sr-only">Resumen del pedido</h2>

      {/* Subtotal */}
      <div className="flex items-center justify-between">
        <span className="text-white/50 text-xs uppercase tracking-widest">Subtotal</span>
        <span className="text-white font-bold text-base">
          {cost?.subtotalAmount?.amount ? (
            <Money data={cost.subtotalAmount} />
          ) : '—'}
        </span>
      </div>

      <p className="text-white/25 text-[11px] leading-relaxed">
        Impuestos y envío calculados al finalizar la compra.
      </p>

      {children}
    </section>
  );
}

function CartCheckoutActions({checkoutUrl}: {checkoutUrl: string}) {
  if (!checkoutUrl) return null;

  return (
    <div className="space-y-3 pt-1">
      <a
        href={checkoutUrl}
        target="_self"
        className="block w-full bg-[#C9A84C] hover:bg-white text-[#0A0F1E] text-center font-bold uppercase tracking-widest text-sm py-4 rounded-full transition-all duration-300"
      >
        Finalizar compra →
      </a>
    </div>
  );
}

/* ─────────────────────────────────────────
   CARRITO VACÍO
───────────────────────────────────────── */
export function CartEmpty({
  hidden = false,
  layout = 'drawer',
  onClose,
}: {
  hidden: boolean;
  layout?: Layouts;
  onClose?: () => void;
}) {
  const scrollRef = useRef(null);
  const {y} = useScroll(scrollRef);
  const isDrawer = layout === 'drawer';

  return (
    <div
      ref={scrollRef}
      hidden={hidden}
      className={clsx(
        'transition overflow-y-scroll',
        isDrawer
          ? 'h-screen-no-nav px-4 py-8'
          : clsx(!hidden && 'grid', 'pb-12 w-full gap-8'),
        y > 0 ? 'border-t border-white/10' : '',
      )}
    >
      {/* Estado vacío */}
      <section className="flex flex-col items-center justify-center gap-5 py-16 text-center">
        {/* Ícono bolsa */}
        <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#C9A84C" strokeWidth="1.5" strokeLinecap="round">
            <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
            <line x1="3" y1="6" x2="21" y2="6"/>
            <path d="M16 10a4 4 0 01-8 0"/>
          </svg>
        </div>

        <div className="space-y-1">
          <p className="text-white font-medium text-sm">Tu carrito está vacío</p>
          <p className="text-white/40 text-xs">Agrega productos para comenzar</p>
        </div>

        <button
          onClick={onClose}
          className="px-8 py-3 bg-[#C9A84C] hover:bg-white text-[#0A0F1E] text-xs font-bold uppercase tracking-widest rounded-full transition-all duration-300"
        >
          Seguir comprando
        </button>
      </section>

      {/* Productos sugeridos */}
      {isDrawer && (
        <section className="mt-4">
          <p className="text-white/40 text-[11px] uppercase tracking-widest text-center mb-4">
            Lo más vendido
          </p>
          <FeaturedProducts
            count={4}
            heading=""
            layout={layout}
            onClose={onClose}
            sortKey="BEST_SELLING"
          />
        </section>
      )}
    </div>
  );
}