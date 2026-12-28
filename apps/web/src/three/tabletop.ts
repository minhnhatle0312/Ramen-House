import * as T from 'three';

// Clone transforms only. Geometry, textures and materials remain owned by the studio.
export function enableTabletop(canvas: HTMLCanvasElement, source: T.Scene) {
  const xr = navigator.xr;
  if (!xr) return () => {};
  let disposed = false,
    pending = false;
  let session: XRSession | undefined;
  let release = () => {};
  const report = (message: string) =>
    canvas.dispatchEvent(new CustomEvent('ar-message', { bubbles: true, detail: message }));
  async function start() {
    if (!xr || disposed || pending || session) return;
    pending = true;
    try {
      const live = await xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'] });
      if (disposed) {
        await live.end();
        return;
      }
      session = live;
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
      renderer.xr.enabled = true;
      renderer.xr.setReferenceSpaceType('local');
      const camera = new T.PerspectiveCamera(60, 1, 0.01, 20);
      const scene = new T.Scene(),
        dish = new T.Group();
      for (const object of source.children) {
        const copy = object.clone();
        if (copy instanceof T.Light) scene.add(copy);
        else dish.add(copy);
      }
      dish.visible = false;
      dish.scale.setScalar(0.085);
      scene.add(dish);
      const marker = new T.Mesh(
        new T.RingGeometry(0.105, 0.116, 64).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: 0xffca73, side: T.DoubleSide }),
      );
      marker.visible = false;
      scene.add(marker);
      let hits: XRHitTestSource | undefined;
      function place() {
        if (!marker.visible) return;
        dish.position.copy(marker.position);
        dish.position.y += 0.065;
        dish.visible = true;
      }
      live.addEventListener('select', place);
      release = () => {
        if (session !== live) return;
        session = undefined;
        live.removeEventListener('select', place);
        try {
          hits?.cancel();
        } catch {}
        renderer.setAnimationLoop(null);
        marker.geometry.dispose();
        marker.material.dispose();
        renderer.dispose();
        if (!disposed) report('Đã trở lại phòng ảnh.');
      };
      live.addEventListener('end', release, { once: true });
      await renderer.xr.setSession(live);
      if (disposed || session !== live) return;
      const viewer = await live.requestReferenceSpace('viewer');
      hits = await live.requestHitTestSource?.({ space: viewer });
      if (!hits) throw Error();
      if (disposed || session !== live) {
        hits.cancel();
        return;
      }
      const transform = new T.Matrix4();
      renderer.setAnimationLoop((_, frame) => {
        const space = renderer.xr.getReferenceSpace();
        if (!frame || !space || !hits) return;
        const pose = frame.getHitTestResults(hits)[0]?.getPose(space);
        marker.visible = false;
        if (pose) {
          transform.fromArray(pose.transform.matrix);
          if (transform.elements[5]! > 0.93) {
            marker.position.setFromMatrixPosition(transform);
            marker.visible = true;
          }
        }
        renderer.render(scene, camera);
      });
    } catch {
      if (session) await session.end().catch(() => {});
      release();
      if (!disposed)
        report(
          'Không mở được AR. Hãy dùng trình duyệt hỗ trợ nhận diện mặt phẳng và cho phép truy cập camera khi được hỏi.',
        );
    } finally {
      pending = false;
    }
  }
  canvas.addEventListener('tabletop', start);
  return () => {
    disposed = true;
    canvas.removeEventListener('tabletop', start);
    if (session) void session.end().catch(release);
  };
}
