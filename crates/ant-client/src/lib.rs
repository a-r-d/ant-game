//! Rust camera, picking, trail sampling, gait and instance preparation.
//! The host only copies contiguous typed arrays and binds browser GPU resources.
mod air;
mod camera;
mod math;
mod scene;
use scene::Scene;
use std::cell::RefCell;
thread_local! {static SCENE: RefCell<Scene> = RefCell::new(Scene::default());}

// SAFETY: each symbol is unique in this standalone Wasm instance. All buffers
// remain owned by Scene. Copy a returned view before the next mutating call.
macro_rules! export {
    ($(fn $name:ident($($arg:ident:$t:ty),*) -> $ret:ty $body:block)*)=>{
        $(#[cfg_attr(target_arch="wasm32",allow(unsafe_code),unsafe(no_mangle))]
          pub extern "C" fn $name($($arg:$t),*) -> $ret $body)*
    }
}
export! {
    fn version()->u32{ant_protocol::snapshot::VERSION}
    fn lane_words()->usize{scene::LANES}
    fn lanes()->*mut f32{SCENE.with_borrow_mut(|s|s.lanes.as_mut_ptr())}
    fn cuts()->*mut f32{SCENE.with_borrow_mut(|s|s.cuts.as_mut_ptr().cast())}
    fn grips()->*mut f32{SCENE.with_borrow_mut(|s|s.grips.as_mut_ptr().cast())}
    fn loaded_grips()->*mut f32{SCENE.with_borrow_mut(|s|s.loaded_grips.as_mut_ptr().cast())}
    fn blade_vertices()->*mut f32{SCENE.with_borrow_mut(|s|s.blade_vertices.as_mut_ptr().cast())}
    fn blade_indices()->*mut u32{SCENE.with_borrow_mut(|s|s.blade_indices.as_mut_ptr())}
    fn input()->*mut u32{SCENE.with_borrow_mut(|s|s.input.as_mut_ptr())}
    fn accept(n:usize)->bool{SCENE.with_borrow_mut(|s|s.accept(n))}
    fn render(time:f32,dt:f32,aspect:f32)->*const f32{SCENE.with_borrow_mut(|s|{s.frame(time,dt,aspect);s.models.as_ptr().cast()})}
    fn benchmark(time:f32)->*const f32{SCENE.with_borrow_mut(|s|{s.benchmark(time);s.models.as_ptr().cast()})}
    fn camera()->*const f32{SCENE.with_borrow(|s|s.view.as_ptr().cast())}
    fn counts()->*const u32{SCENE.with_borrow(|s|s.counts.as_ptr())}
    fn status()->*const u32{SCENE.with_borrow(|s|s.status.as_ptr())}
    fn stock_at(x:f32,y:f32)->u32{SCENE.with_borrow(|s|s.stock_at(x,y))}
    fn control(action:u32,x:f32,y:f32)->(){SCENE.with_borrow_mut(|s|s.control(action,x,y));}
}
