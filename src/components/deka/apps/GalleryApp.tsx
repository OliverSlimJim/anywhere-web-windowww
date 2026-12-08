import { useEffect, useRef, useState } from "react";
import { Images, Upload, X } from "lucide-react";

type GalleryImage = { id: string; name: string; url: string };

export function GalleryApp() {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [active, setActive] = useState<string>("");
  const imagesRef = useRef(images);
  imagesRef.current = images;
  useEffect(() => () => imagesRef.current.forEach(image => URL.revokeObjectURL(image.url)), []);
  const addImages = (files: FileList | null) => {
    if (!files?.length) return;
    const next = Array.from(files).filter(file => file.type.startsWith("image/")).map(file => ({ id: crypto.randomUUID(), name: file.name, url: URL.createObjectURL(file) }));
    setImages(current => [...current, ...next]);
    if (next[0]) setActive(next[0].id);
  };
  const selected = images.find(image => image.id === active);
  return <div className="flex h-full min-h-0 flex-col bg-background p-4 text-foreground"><div className="mb-4 flex flex-wrap items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary"><Images className="h-5 w-5" /></span><div className="min-w-0 flex-1"><h2 className="font-display text-xl font-semibold">Gallery</h2><p className="text-xs text-muted-foreground">Preview images locally; nothing is uploaded.</p></div><label className="flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"><Upload className="h-4 w-4" /> Add images<input className="sr-only" type="file" accept="image/*" multiple onChange={event => { addImages(event.target.files); event.currentTarget.value = ""; }} /></label></div>{selected && <div className="mb-4 grid min-h-0 flex-1 place-items-center overflow-hidden rounded-xl border bg-card p-3"><img src={selected.url} alt={selected.name} className="max-h-full max-w-full rounded-lg object-contain" /></div>}<div className="grid grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5">{images.map(image => <div key={image.id} className={"group relative overflow-hidden rounded-lg border " + (image.id === active ? "border-primary ring-1 ring-primary" : "border-border")}><button type="button" onClick={() => setActive(image.id)} className="block aspect-square w-full"><img src={image.url} alt={image.name} className="h-full w-full object-cover" /></button><button type="button" aria-label={"Remove " + image.name} title="Remove image" onClick={() => { URL.revokeObjectURL(image.url); setImages(current => current.filter(item => item.id !== image.id)); if (active === image.id) setActive(images.find(item => item.id !== image.id)?.id ?? ""); }} className="absolute right-1 top-1 rounded-md bg-black/70 p-1 text-white"><X className="h-3 w-3" /></button></div>)}</div>{!images.length && <div className="grid flex-1 place-items-center rounded-xl border border-dashed p-8 text-center"><div><Images className="mx-auto mb-3 h-9 w-9 text-primary" /><p className="text-sm font-semibold">Your gallery is empty</p><p className="mt-1 text-xs text-muted-foreground">Add images from your device to view them here.</p></div></div>}</div>;
}
