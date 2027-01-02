// One delegated opener per document, one disposable session per open dialog. Only the current
// full-size image is loaded; original screenshot links remain usable without JavaScript.

import { closeAllModals, openModal } from '@/components/ui/modal-controller';

import {
  adjacentImage,
  clampZoom,
  fittedWidth,
  LIGHTBOX_HEIGHT_ATTR,
  LIGHTBOX_ID,
  LIGHTBOX_MAX_ZOOM,
  LIGHTBOX_MIN_ZOOM,
  LIGHTBOX_VIEW_ATTR,
  LIGHTBOX_WIDTH_ATTR,
  LIGHTBOX_ZOOM_STEP,
  type Point,
  swipeDirection,
} from './lightbox';

const installed = new WeakSet<Document>();
const sessions = new WeakMap<HTMLDialogElement, () => void>();
const LINK_SELECTOR = `a[${LIGHTBOX_WIDTH_ATTR}][${LIGHTBOX_HEIGHT_ATTR}]`;

function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function openGallery(dialog: HTMLDialogElement, opener: HTMLAnchorElement): boolean {
  const doc = dialog.ownerDocument;
  const view = dialog.querySelector<HTMLElement>(`[${LIGHTBOX_VIEW_ATTR}]`);
  const canvas = dialog.querySelector<HTMLElement>('[data-lightbox-canvas]');
  const position = dialog.querySelector<HTMLElement>('[data-lightbox-position]');
  const findControl = (action: string) =>
    dialog.querySelector<HTMLButtonElement>(`[data-lightbox-action="${action}"]`);
  const previous = findControl('previous');
  const next = findControl('next');
  const zoomIn = findControl('zoom-in');
  const zoomOut = findControl('zoom-out');
  if (!view || !canvas || !position || !previous || !next || !zoomIn || !zoomOut) return false;

  const links = [...doc.querySelectorAll<HTMLAnchorElement>(LINK_SELECTOR)];
  let index = links.indexOf(opener);
  if (index < 0) return false;

  sessions.get(dialog)?.();
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const pointers = new Map<number, Point>();
  let swipeStart: Point | undefined;
  let zoom = LIGHTBOX_MIN_ZOOM;
  let sourceWidth = 0;
  let sourceHeight = 0;
  const image = doc.createElement('img');
  image.className = 'lightbox__image';
  image.draggable = false;
  canvas.replaceChildren(image);

  const center = (): Point => {
    const rect = view.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };

  const updateSize = (): void => {
    const width = fittedWidth(sourceWidth, sourceHeight, view.clientWidth, view.clientHeight);
    image.style.inlineSize = `${width * zoom}px`;
    view.toggleAttribute('data-zoomed', zoom > LIGHTBOX_MIN_ZOOM);
    zoomIn.setAttribute('aria-disabled', String(zoom >= LIGHTBOX_MAX_ZOOM));
    zoomOut.setAttribute('aria-disabled', String(zoom <= LIGHTBOX_MIN_ZOOM));
  };

  const changeZoom = (requested: number, from = center(), to = from): void => {
    const old = image.getBoundingClientRect();
    if (old.width === 0 || old.height === 0) return;
    const rx = (from.x - old.left) / old.width;
    const ry = (from.y - old.top) / old.height;
    zoom = clampZoom(requested);
    updateSize();
    const resized = image.getBoundingClientRect();
    view.scrollLeft += resized.left + rx * resized.width - to.x;
    view.scrollTop += resized.top + ry * resized.height - to.y;
  };

  const show = (): void => {
    const link = links[index];
    if (!link) return;
    zoom = LIGHTBOX_MIN_ZOOM;
    image.alt = link.querySelector('img')?.alt ?? '';
    sourceWidth = Number(link.getAttribute(LIGHTBOX_WIDTH_ATTR));
    sourceHeight = Number(link.getAttribute(LIGHTBOX_HEIGHT_ATTR));
    image.width = sourceWidth;
    image.height = sourceHeight;
    image.src = link.href;
    position.textContent = `${index + 1} / ${links.length}`;
    const single = String(links.length < 2);
    previous.setAttribute('aria-disabled', single);
    next.setAttribute('aria-disabled', single);
    updateSize();
    view.scrollTo(0, 0);
  };

  const navigate = (direction: -1 | 1): void => {
    if (links.length < 2) return;
    index = adjacentImage(index, direction, links.length);
    show();
  };

  previous.addEventListener('click', () => navigate(-1), options);
  next.addEventListener('click', () => navigate(1), options);
  zoomIn.addEventListener('click', () => changeZoom(zoom * LIGHTBOX_ZOOM_STEP), options);
  zoomOut.addEventListener('click', () => changeZoom(zoom / LIGHTBOX_ZOOM_STEP), options);

  dialog.addEventListener(
    'keydown',
    (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      // At higher zoom the focused viewport keeps native keyboard panning.
      if (event.target === view && zoom > LIGHTBOX_MIN_ZOOM) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        navigate(event.key === 'ArrowLeft' ? -1 : 1);
      }
    },
    options,
  );

  view.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0) return;
      const point = { x: event.clientX, y: event.clientY };
      pointers.set(event.pointerId, point);
      view.setPointerCapture(event.pointerId);
      swipeStart = pointers.size === 1 && zoom === LIGHTBOX_MIN_ZOOM ? point : undefined;
    },
    options,
  );

  view.addEventListener(
    'pointermove',
    (event) => {
      const old = pointers.get(event.pointerId);
      if (!old) return;
      const point = { x: event.clientX, y: event.clientY };
      const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)?.[1];
      pointers.set(event.pointerId, point);
      if (other) {
        const before = distance(old, other);
        if (before > 0) {
          changeZoom(
            (zoom * distance(point, other)) / before,
            midpoint(old, other),
            midpoint(point, other),
          );
        }
      } else if (zoom > LIGHTBOX_MIN_ZOOM) {
        view.scrollLeft -= point.x - old.x;
        view.scrollTop -= point.y - old.y;
      }
    },
    options,
  );

  view.addEventListener(
    'pointerup',
    (event) => {
      if (!pointers.delete(event.pointerId)) return;
      if (swipeStart && pointers.size === 0 && zoom === LIGHTBOX_MIN_ZOOM) {
        const direction = swipeDirection(swipeStart, { x: event.clientX, y: event.clientY });
        if (direction) navigate(direction);
      }
      swipeStart = undefined;
    },
    options,
  );

  const cancelPointer = (event: PointerEvent): void => {
    pointers.delete(event.pointerId);
    swipeStart = undefined;
  };
  view.addEventListener('pointercancel', cancelPointer, options);
  view.addEventListener('lostpointercapture', cancelPointer, options);

  const resize = new ResizeObserver(updateSize);
  const cleanup = (): void => {
    controller.abort();
    resize.disconnect();
    pointers.clear();
    canvas.replaceChildren();
    sessions.delete(dialog);
  };
  sessions.set(dialog, cleanup);
  dialog.addEventListener(
    'close',
    () => {
      if (!dialog.open) cleanup();
    },
    options,
  );

  openModal(dialog, opener);
  show();
  resize.observe(view);
  return true;
}

function onClick(event: MouseEvent): void {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  const link = target.closest<HTMLAnchorElement>(LINK_SELECTOR);
  if (!link) return;
  const dialog = link.ownerDocument.getElementById(LIGHTBOX_ID);
  if (!(dialog instanceof HTMLDialogElement)) return;

  if (openGallery(dialog, link)) event.preventDefault();
}

export function installLightbox(doc: Document): void {
  if (installed.has(doc)) return;
  installed.add(doc);
  doc.addEventListener('click', onClick);
  doc.addEventListener('astro:before-swap', () => {
    const dialog = doc.getElementById(LIGHTBOX_ID);
    closeAllModals();
    if (dialog instanceof HTMLDialogElement) sessions.get(dialog)?.();
  });
}
