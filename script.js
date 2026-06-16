/* ═══════════════════════════════════════════════════════════════
   MORPHITECTURE — COMPLETE JAVASCRIPT v3.0
   Apartment & Bungalow Styles | Drag & Drop | Boundary Walls | More Shapes
   ═══════════════════════════════════════════════════════════════ */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ═══════════════════════════════════════════════════════════════
// APP STATE
// ═══════════════════════════════════════════════════════════════
class AppState {
    static instance = null;
    constructor() {
        if (AppState.instance) return AppState.instance;
        this.config = {
            houseStyle: 'modern',
            plotSize: 120,
            plotShape: 'square',
            shape: 'rectangle',
            floors: 1,
            material: 'concrete',
            package: 'standard',
            designSeed: 1,
            boundaryWall: true,
            boundaryWallStyle: 'concrete',
            gate: true,
            gateStyle: 'sliding',
            // Drag-drop placed elements
            placedElements: [],
            elements: {
                doors: true, doorsDesign: 'modern',
                windows: true, windowsDesign: 'modern',
                balconies: false, balconiesDesign: 'glass',
                rooftop: false,
                garage: false, garageDesign: 'single',
                garden: false, gardenDesign: 'front',
                porch: false, porchDesign: 'covered'
            }
        };
        this.user = { name: '', email: '', phone: '', savedDesigns: [], renderHistory: [], projects: [] };
        this.loadFromStorage();
        AppState.instance = this;
    }
    static getInstance() { if (!AppState.instance) new AppState(); return AppState.instance; }
    updateConfig(key, value) {
        this.config[key] = value; this.saveToStorage();
        window.dispatchEvent(new CustomEvent('configChanged', { detail: { key, value, config: this.config } }));
    }
    updateElement(key, value) {
        this.config.elements[key] = value; this.saveToStorage();
        window.dispatchEvent(new CustomEvent('configChanged', { detail: { key: 'elements', value: this.config.elements, config: this.config } }));
    }
    addPlacedElement(element) {
        this.config.placedElements.push(element);
        this.saveToStorage();
        window.dispatchEvent(new CustomEvent('configChanged', { detail: { key: 'placedElements', config: this.config } }));
    }
    removePlacedElement(id) {
        this.config.placedElements = this.config.placedElements.filter(e => e.id !== id);
        this.saveToStorage();
    }
    getConfig() { return { ...this.config }; }
    saveDesign(design) {
        design.id = Date.now().toString();
        design.date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        this.user.savedDesigns.unshift(design);
        if (this.user.savedDesigns.length > 20) this.user.savedDesigns = this.user.savedDesigns.slice(0, 20);
        this.saveToStorage();
    }
    deleteDesign(id) { this.user.savedDesigns = this.user.savedDesigns.filter(d => d.id !== id); this.saveToStorage(); }
    addRender(renderData) {
        renderData.id = Date.now().toString(); renderData.timestamp = new Date().toLocaleString();
        this.user.renderHistory.unshift(renderData);
        if (this.user.renderHistory.length > 50) this.user.renderHistory = this.user.renderHistory.slice(0, 50);
        this.saveToStorage();
    }
    saveToStorage() {
        try { localStorage.setItem('morphitecture_config', JSON.stringify(this.config)); localStorage.setItem('morphitecture_user', JSON.stringify(this.user)); } catch(e) {}
    }
    loadFromStorage() {
        try {
            const c = localStorage.getItem('morphitecture_config'); const u = localStorage.getItem('morphitecture_user');
            if (c) this.config = { ...this.config, ...JSON.parse(c) };
            if (u) this.user = { ...this.user, ...JSON.parse(u) };
        } catch(e) {}
    }
}

// ═══════════════════════════════════════════════════════════════
// PRICE CALCULATOR
// ═══════════════════════════════════════════════════════════════
class PriceCalculator {
    static BASE_RATE = 4500;
    static STYLE_MULTIPLIERS = { modern: 1.0, apartment: 1.2, bungalow: 0.9, villa: 1.5 };
    static FLOOR_MULTIPLIERS = { 1: 1.0, 2: 1.35, 3: 1.65, 4: 1.9 };
    static PACKAGE_MULTIPLIERS = { standard: 1.0, premium: 1.5 };
    static calculate(plotSize, floors, packageType = 'standard', style = 'modern') {
        const styleMult = this.STYLE_MULTIPLIERS[style] || 1.0;
        const floorMult = this.FLOOR_MULTIPLIERS[floors] || 1.0;
        const pkgMult = this.PACKAGE_MULTIPLIERS[packageType] || 1.0;
        const total = Math.round(this.BASE_RATE * plotSize * floorMult * pkgMult * styleMult);
        return { baseRate: this.BASE_RATE, plotSize, floorMultiplier: floorMult, packageMultiplier: pkgMult, styleMultiplier: styleMult, total, formatted: new Intl.NumberFormat('en-PK').format(total) };
    }
    static getFeatures(packageType) {
        const features = {
            standard: [
                { name: '3D Digital Twin Access', included: true }, { name: 'Basic Material Selection', included: true },
                { name: '2 Design Revisions', included: true }, { name: 'Email Support', included: true },
                { name: 'VR Walkthrough', included: false }, { name: 'Priority Rendering', included: false }, { name: 'Dedicated Architect', included: false }
            ],
            premium: [
                { name: '3D Digital Twin Access', included: true }, { name: 'Advanced Material Selection', included: true },
                { name: 'Unlimited Design Revisions', included: true }, { name: '24/7 Priority Support', included: true },
                { name: 'VR Walkthrough', included: true }, { name: 'Priority Rendering', included: true }, { name: 'Dedicated Architect', included: true }
            ]
        };
        return features[packageType] || features.standard;
    }
}

// ═══════════════════════════════════════════════════════════════
// SEEDED RANDOM
// ═══════════════════════════════════════════════════════════════
class SeededRandom {
    constructor(seed) { this.seed = seed; }
    next() { this.seed = (this.seed * 9301 + 49297) % 233280; return this.seed / 233280; }
    nextInt(min, max) { return Math.floor(this.next() * (max - min + 1)) + min; }
}

// ═══════════════════════════════════════════════════════════════
// ENHANCED HOUSE GENERATOR — Modern, Apartment, Bungalow, Villa
// ═══════════════════════════════════════════════════════════════
class ModernHouseGenerator {
    constructor() { this.rng = new SeededRandom(1); this.interactables = []; }
    setSeed(seed) { this.rng = new SeededRandom(seed); }

    generate(scene, config) {
        const group = new THREE.Group();
        group.name = 'houseGroup';
        this.interactables = [];
        const { houseStyle, plotSize, plotShape, floors, material, elements, designSeed, boundaryWall, boundaryWallStyle, gate, gateStyle } = config;
        this.setSeed(designSeed);

        const scaleFactor = Math.sqrt(plotSize / 500);
        const floorHeight = houseStyle === 'apartment' ? 3.0 : (houseStyle === 'bungalow' ? 3.5 : 3.2);
        const wallThickness = 0.18;
        let triangleCount = 0;

        const materials = this.createMaterials(material, designSeed);
        const baseDimensions = this.getBaseDimensions(plotShape, scaleFactor);

        // Ground plane
        const groundGeo = new THREE.PlaneGeometry(baseDimensions.width * 5, baseDimensions.depth * 5, 8, 8);
        const groundMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.98, metalness: 0 });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.02;
        ground.receiveShadow = true;
        group.add(ground);

        // Boundary Wall
        if (boundaryWall) {
            const wallGroup = this.buildBoundaryWall(baseDimensions, boundaryWallStyle, gate, gateStyle, materials);
            group.add(wallGroup);
            triangleCount += this.estimateTriangles(wallGroup);
        }

        // House based on style
        const houseGroup = new THREE.Group();
        if (houseStyle === 'apartment') {
            const apt = this.buildApartment(baseDimensions, floors, floorHeight, wallThickness, materials, elements);
            houseGroup.add(apt);
        } else if (houseStyle === 'bungalow') {
            const bung = this.buildBungalow(baseDimensions, floors, floorHeight, wallThickness, materials, elements);
            houseGroup.add(bung);
        } else if (houseStyle === 'villa') {
            const villa = this.buildVilla(baseDimensions, floors, floorHeight, wallThickness, materials, elements);
            houseGroup.add(villa);
        } else {
            // Modern (default)
            for (let floor = 0; floor < floors; floor++) {
                const yPos = floor * floorHeight;
                const floorGroup = this.buildFloor(baseDimensions, floor, floors, floorHeight, wallThickness, materials, elements);
                floorGroup.position.y = yPos;
                houseGroup.add(floorGroup);
            }
            const roofGroup = this.buildRooftop(baseDimensions, floors, floorHeight, materials, elements.rooftop);
            houseGroup.add(roofGroup);
        }

        // Garage
        if (elements.garage) {
            const garage = this.buildGarage(baseDimensions, materials, elements.garageDesign);
            houseGroup.add(garage);
        }

        // Garden / Central Courtyard
        if (elements.garden) {
            const garden = this.buildGarden(baseDimensions, scaleFactor, materials, elements.gardenDesign);
            houseGroup.add(garden);
        }

        // Porch
        if (elements.porch) {
            const porch = this.buildPorch(baseDimensions.width * 0.5, materials, elements.porchDesign);
            porch.position.set(0, 0, baseDimensions.depth / 2 + 1.0);
            houseGroup.add(porch);
        }

        // Foundation
        const foundationGeo = new THREE.BoxGeometry(baseDimensions.width + 0.8, 0.4, baseDimensions.depth + 0.8);
        const foundationMat = new THREE.MeshStandardMaterial({ color: 0x3a3d45, roughness: 0.95 });
        const foundation = new THREE.Mesh(foundationGeo, foundationMat);
        foundation.position.y = -0.2;
        foundation.receiveShadow = true;
        foundation.castShadow = true;
        houseGroup.add(foundation);

        group.add(houseGroup);
        triangleCount += this.estimateTriangles(houseGroup);

        // Driveway
        const drivewayGeo = new THREE.BoxGeometry(baseDimensions.width * 0.3, 0.04, baseDimensions.depth * 1.5);
        const drivewayMat = new THREE.MeshStandardMaterial({ color: 0x2a2d35, roughness: 0.95 });
        const driveway = new THREE.Mesh(drivewayGeo, drivewayMat);
        driveway.position.set(0, 0.02, baseDimensions.depth * 0.75 + baseDimensions.depth * 0.5);
        driveway.receiveShadow = true;
        group.add(driveway);

        scene.add(group);
        return { group, triangleCount, interactables: this.interactables };
    }

    createMaterials(primaryMaterial, seed) {
        const rng = new SeededRandom(seed * 17);
        const roughVar = rng.next() * 0.1;
        const matColors = {
            concrete: { wall: 0x8a8f98, accent: 0x6b7280, roof: 0x4a4f58, trim: 0x9aa0aa },
            glass:    { wall: 0xc8e0e8, accent: 0xa0c8d8, roof: 0x78a8c0, trim: 0xe0f0f8 },
            wood:     { wall: 0xc4a77d, accent: 0xa08060, roof: 0x8a6b4b, trim: 0xddbf90 },
            brick:    { wall: 0xb5654c, accent: 0x954535, roof: 0x753525, trim: 0xcc7a60 },
            stone:    { wall: 0x8a8a82, accent: 0x6a6a62, roof: 0x5a5a52, trim: 0xaaaaa2 },
            marble:   { wall: 0xe8e4e0, accent: 0xd0ccc8, roof: 0xc0bcb8, trim: 0xf0ece8 }
        };
        const c = matColors[primaryMaterial] || matColors.concrete;
        return {
            wall:    new THREE.MeshStandardMaterial({ color: c.wall,    roughness: 0.82 + roughVar, metalness: 0.02 }),
            accent:  new THREE.MeshStandardMaterial({ color: c.accent,  roughness: 0.80 + roughVar, metalness: 0.08 }),
            roof:    new THREE.MeshStandardMaterial({ color: c.roof,    roughness: 0.90,             metalness: 0.03 }),
            trim:    new THREE.MeshStandardMaterial({ color: c.trim,    roughness: 0.70,             metalness: 0.15 }),
            glass:   new THREE.MeshPhysicalMaterial({ color: 0x88ccff, roughness: 0.02, metalness: 0.0, transparent: true, opacity: 0.35, transmission: 0.88, ior: 1.5 }),
            glassDark: new THREE.MeshPhysicalMaterial({ color: 0x446688, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.55 }),
            frame:   new THREE.MeshStandardMaterial({ color: 0x252830, roughness: 0.3,  metalness: 0.7 }),
            doorMat: new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.55, metalness: 0.12 }),
            balcony: new THREE.MeshStandardMaterial({ color: 0x5a5e68, roughness: 0.45, metalness: 0.55 }),
            railing: new THREE.MeshStandardMaterial({ color: 0x2a2c32, roughness: 0.2,  metalness: 0.85 }),
            garden:  new THREE.MeshStandardMaterial({ color: 0x2d6a2d, roughness: 0.95, metalness: 0.0 }),
            path:    new THREE.MeshStandardMaterial({ color: 0x888878, roughness: 0.92, metalness: 0.0 }),
            steel:   new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.25, metalness: 0.90 }),
            dark:    new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.6,  metalness: 0.3  }),
            boundary: new THREE.MeshStandardMaterial({ color: 0x6a6e78, roughness: 0.85, metalness: 0.05 }),
            fence:   new THREE.MeshStandardMaterial({ color: 0x3a3d45, roughness: 0.3,  metalness: 0.8 }),
            gate:    new THREE.MeshStandardMaterial({ color: 0x4a4e58, roughness: 0.35, metalness: 0.65 })
        };
    }

    getBaseDimensions(shape, scale) {
        const base = { width: 6.5 * scale, depth: 5.5 * scale };
        switch(shape) {
            case 'square': return { width: base.width, depth: base.width };
            case 'rectangle': return { width: base.width * 1.5, depth: base.depth * 0.8 };
            case 'long': return { width: base.width * 0.7, depth: base.depth * 1.6 };
            case 'l-shape': return { width: base.width, depth: base.depth, wingWidth: base.width * 0.48, wingDepth: base.depth * 0.6, wingOffset: base.width * 0.25 };
            case 'u-shape': return { width: base.width, depth: base.depth, wingWidth: base.width * 0.28, wingDepth: base.depth * 0.5, courtyard: base.width * 0.28 };
            case 'courtyard': return { width: base.width, depth: base.depth, courtyard: base.width * 0.3 };
            default: return base;
        }
    }

    // ─── APARTMENT BUILDER ───
    buildApartment(dims, totalFloors, floorHeight, thickness, materials, elements) {
        const group = new THREE.Group();
        const { width, depth } = dims;
        const aptWidth = width * 0.9;
        const aptDepth = depth * 0.9;

        for (let floor = 0; floor < totalFloors; floor++) {
            const yPos = floor * floorHeight;
            const floorGroup = new THREE.Group();

            // Main apartment block
            const wallHeight = floorHeight - 0.3;
            const blockGeo = new THREE.BoxGeometry(aptWidth, wallHeight, aptDepth);
            const block = new THREE.Mesh(blockGeo, materials.wall);
            block.position.y = wallHeight / 2;
            block.castShadow = true; block.receiveShadow = true;
            floorGroup.add(block);

            // Horizontal bands (apartment style)
            const bandGeo = new THREE.BoxGeometry(aptWidth + 0.2, 0.25, aptDepth + 0.2);
            const band = new THREE.Mesh(bandGeo, materials.trim);
            band.position.y = wallHeight / 2;
            floorGroup.add(band);

            // Windows - apartment style (more, smaller windows)
            const windowCountW = Math.max(2, Math.floor(aptWidth / 2.0));
            const windowCountD = Math.max(2, Math.floor(aptDepth / 2.0));
            const wW = 0.7; const wH = 1.0;

            // Front & back windows
            for (let side = 0; side < 2; side++) {
                const zPos = side === 0 ? aptDepth / 2 : -aptDepth / 2;
                for (let i = 0; i < windowCountW; i++) {
                    const wx = (i + 0.5) * (aptWidth / windowCountW) - aptWidth / 2;
                    this._addWindow(floorGroup, wx, 0.3, zPos, wW, wH, materials, 'modern');
                }
            }

            // Side windows
            for (let side = 0; side < 2; side++) {
                const xPos = side === 0 ? aptWidth / 2 : -aptWidth / 2;
                for (let i = 0; i < windowCountD; i++) {
                    const wz = (i + 0.5) * (aptDepth / windowCountD) - aptDepth / 2;
                    this._addWindow(floorGroup, xPos, 0.3, wz, wW, wH, materials, 'modern', true);
                }
            }

            // Balconies on upper floors
            if (elements.balconies && floor > 0) {
                const balcony = this.buildBalcony(aptWidth * 0.7, 1.2, materials, elements.balconiesDesign);
                balcony.position.set(0, 0.08, aptDepth / 2 + 0.6);
                floorGroup.add(balcony);
            }

            // Entrance on ground floor
            if (floor === 0) {
                const door = this.buildDoor(materials, elements.doorsDesign || 'modern', 1.2, 2.4);
                door.position.set(0, 0, aptDepth / 2 + 0.05);
                floorGroup.add(door);

                // Canopy over entrance
                const canopyGeo = new THREE.BoxGeometry(2.5, 0.12, 1.5);
                const canopy = new THREE.Mesh(canopyGeo, materials.accent);
                canopy.position.set(0, 2.8, aptDepth / 2 + 0.8);
                canopy.castShadow = true;
                floorGroup.add(canopy);
            }

            // Floor slab
            const slabGeo = new THREE.BoxGeometry(aptWidth + 0.3, 0.25, aptDepth + 0.3);
            const slab = new THREE.Mesh(slabGeo, materials.trim);
            slab.position.y = wallHeight + 0.125;
            slab.castShadow = true;
            floorGroup.add(slab);

            floorGroup.position.y = yPos;
            group.add(floorGroup);
        }

        // Flat roof for apartment
        const roofY = totalFloors * floorHeight + 0.14;
        const roofGeo = new THREE.BoxGeometry(aptWidth + 0.5, 0.3, aptDepth + 0.5);
        const roof = new THREE.Mesh(roofGeo, materials.roof);
        roof.position.y = roofY + 0.15;
        roof.castShadow = true;
        group.add(roof);

        // Rooftop features
        if (elements.rooftop) {
            const featureType = this.rng.nextInt(0, 2);
            if (featureType === 0) {
                // Water tank
                const tankGeo = new THREE.CylinderGeometry(0.8, 0.8, 1.2, 12);
                const tank = new THREE.Mesh(tankGeo, new THREE.MeshStandardMaterial({ color: 0x2a3a4a, roughness: 0.4 }));
                tank.position.set(aptWidth * 0.25, roofY + 0.9, aptDepth * 0.25);
                tank.castShadow = true;
                group.add(tank);
            } else if (featureType === 1) {
                // Solar panels
                for (let row = 0; row < 2; row++) {
                    for (let col = 0; col < 3; col++) {
                        const panelGeo = new THREE.BoxGeometry(aptWidth * 0.18, 0.04, aptDepth * 0.15);
                        const panel = new THREE.Mesh(panelGeo, new THREE.MeshStandardMaterial({ color: 0x1a1a3a, roughness: 0.1, metalness: 0.85 }));
                        panel.position.set((col - 1) * aptWidth * 0.22, roofY + 0.35, (row - 0.5) * aptDepth * 0.22);
                        panel.rotation.x = 0.2;
                        panel.castShadow = true;
                        group.add(panel);
                    }
                }
            }
        }

        return group;
    }

    // ─── BUNGALOW BUILDER ───
    buildBungalow(dims, totalFloors, floorHeight, thickness, materials, elements) {
        const group = new THREE.Group();
        const { width, depth } = dims;

        // Bungalow is wider, lower
        const bungWidth = width * 1.1;
        const bungDepth = depth * 1.0;

        for (let floor = 0; floor < totalFloors; floor++) {
            const yPos = floor * floorHeight;
            const floorGroup = new THREE.Group();
            const wallHeight = floorHeight - 0.3;

            // Main walls with pitched roof look (even for multi-floor)
            this._addWallSection(floorGroup, bungWidth, wallHeight, thickness, 'front',
                elements.doors && floor === 0, elements.windows, floor, materials,
                0, wallHeight / 2, bungDepth / 2, 0, elements);
            this._addWallSection(floorGroup, bungWidth, wallHeight, thickness, 'back',
                false, elements.windows, floor, materials,
                0, wallHeight / 2, -bungDepth / 2, 0, elements);
            this._addWallSection(floorGroup, bungDepth, wallHeight, thickness, 'side',
                false, elements.windows, floor, materials,
                -bungWidth / 2, wallHeight / 2, 0, Math.PI / 2, elements);
            this._addWallSection(floorGroup, bungDepth, wallHeight, thickness, 'side',
                false, elements.windows, floor, materials,
                bungWidth / 2, wallHeight / 2, 0, Math.PI / 2, elements);

            // Veranda / Porch for bungalow
            if (elements.porch && floor === 0) {
                const porch = this.buildPorch(bungWidth * 0.6, materials, elements.porchDesign || 'veranda');
                porch.position.set(0, 0, bungDepth / 2 + 1.5);
                floorGroup.add(porch);
            }

            // Floor slab
            const slabGeo = new THREE.BoxGeometry(bungWidth + 0.3, 0.28, bungDepth + 0.3);
            const slab = new THREE.Mesh(slabGeo, materials.trim);
            slab.position.y = wallHeight + 0.14;
            slab.castShadow = true;
            floorGroup.add(slab);

            floorGroup.position.y = yPos;
            group.add(floorGroup);
        }

        // Pitched roof for bungalow
        const roofY = totalFloors * floorHeight + 0.14;
        const roofGroup = this.buildPitchedRoof(bungWidth, bungDepth, materials);
        roofGroup.position.y = roofY;
        group.add(roofGroup);

        // Chimney
        const chimneyGeo = new THREE.BoxGeometry(0.5, 1.5, 0.5);
        const chimney = new THREE.Mesh(chimneyGeo, materials.trim);
        chimney.position.set(bungWidth * 0.2, roofY + 1.5, bungDepth * 0.1);
        chimney.castShadow = true;
        group.add(chimney);

        return group;
    }

    buildPitchedRoof(width, depth, materials) {
        const group = new THREE.Group();
        const roofHeight = width * 0.35;

        // Main roof prism
        const roofShape = new THREE.Shape();
        roofShape.moveTo(-width / 2 - 0.4, 0);
        roofShape.lineTo(0, roofHeight);
        roofShape.lineTo(width / 2 + 0.4, 0);
        roofShape.lineTo(-width / 2 - 0.4, 0);

        const extrudeSettings = { depth: depth + 0.8, bevelEnabled: false };
        const roofGeo = new THREE.ExtrudeGeometry(roofShape, extrudeSettings);
        const roof = new THREE.Mesh(roofGeo, materials.roof);
        roof.position.z = -(depth + 0.8) / 2;
        roof.castShadow = true;
        group.add(roof);

        // Roof overhang trim
        const overhangGeo = new THREE.BoxGeometry(width + 1.0, 0.15, depth + 1.0);
        const overhang = new THREE.Mesh(overhangGeo, materials.trim);
        overhang.position.y = -0.05;
        group.add(overhang);

        return group;
    }

    // ─── VILLA BUILDER ───
    buildVilla(dims, totalFloors, floorHeight, thickness, materials, elements) {
        const group = new THREE.Group();
        const { width, depth } = dims;

        // Villa has multiple wings
        const mainWidth = width * 0.7;
        const mainDepth = depth * 0.8;
        const wingWidth = width * 0.35;
        const wingDepth = depth * 0.5;

        for (let floor = 0; floor < totalFloors; floor++) {
            const yPos = floor * floorHeight;
            const floorGroup = new THREE.Group();
            const wallHeight = floorHeight - 0.3;

            // Main block
            const mainGeo = new THREE.BoxGeometry(mainWidth, wallHeight, mainDepth);
            const mainBlock = new THREE.Mesh(mainGeo, materials.wall);
            mainBlock.position.set(-width * 0.1, wallHeight / 2, -depth * 0.05);
            mainBlock.castShadow = true; mainBlock.receiveShadow = true;
            floorGroup.add(mainBlock);

            // Right wing
            const wingGeo = new THREE.BoxGeometry(wingWidth, wallHeight, wingDepth);
            const wing = new THREE.Mesh(wingGeo, materials.accent);
            wing.position.set(mainWidth / 2 + wingWidth / 2 - width * 0.1, wallHeight / 2, mainDepth / 2 - wingDepth / 2 - depth * 0.05);
            wing.castShadow = true;
            floorGroup.add(wing);

            // Large windows for villa
            const windowW = 1.5; const windowH = 1.8;
            // Front main windows
            for (let i = 0; i < 3; i++) {
                const wx = -mainWidth / 2 + (i + 0.5) * (mainWidth / 3) - width * 0.1;
                this._addWindow(floorGroup, wx, 0.5, mainDepth / 2 - depth * 0.05, windowW, windowH, materials, 'floor');
            }

            // Entrance
            if (floor === 0) {
                const door = this.buildDoor(materials, 'french', 1.6, 2.6);
                door.position.set(-width * 0.1, 0, mainDepth / 2 - depth * 0.05 + 0.05);
                floorGroup.add(door);

                // Grand porch
                const porch = this.buildPorch(mainWidth * 0.4, materials, 'covered');
                porch.position.set(-width * 0.1, 0, mainDepth / 2 - depth * 0.05 + 1.5);
                floorGroup.add(porch);
            }

            // Floor slab
            const slabGeo = new THREE.BoxGeometry(width + 0.5, 0.3, depth + 0.5);
            const slab = new THREE.Mesh(slabGeo, materials.trim);
            slab.position.set(-width * 0.1, wallHeight + 0.15, -depth * 0.05);
            slab.castShadow = true;
            floorGroup.add(slab);

            floorGroup.position.y = yPos;
            group.add(floorGroup);
        }

        // Villa roof - flat with parapet
        const roofY = totalFloors * floorHeight + 0.14;
        const roofGeo = new THREE.BoxGeometry(width + 0.6, 0.25, depth + 0.6);
        const roof = new THREE.Mesh(roofGeo, materials.roof);
        roof.position.set(-width * 0.1, roofY + 0.125, -depth * 0.05);
        roof.castShadow = true;
        group.add(roof);

        // Parapet
        const parapetH = 0.6;
        const sides = [
            { geo: new THREE.BoxGeometry(width + 0.6, parapetH, 0.18), pos: [-width * 0.1, roofY + 0.25 + parapetH / 2, (depth + 0.6) / 2 - depth * 0.05] },
            { geo: new THREE.BoxGeometry(width + 0.6, parapetH, 0.18), pos: [-width * 0.1, roofY + 0.25 + parapetH / 2, -(depth + 0.6) / 2 - depth * 0.05] },
            { geo: new THREE.BoxGeometry(0.18, parapetH, depth + 0.6), pos: [(width + 0.6) / 2 - width * 0.1, roofY + 0.25 + parapetH / 2, -depth * 0.05] },
            { geo: new THREE.BoxGeometry(0.18, parapetH, depth + 0.6), pos: [-(width + 0.6) / 2 - width * 0.1, roofY + 0.25 + parapetH / 2, -depth * 0.05] }
        ];
        sides.forEach(({ geo, pos }) => {
            const m = new THREE.Mesh(geo, materials.trim);
            m.position.set(...pos);
            m.castShadow = true;
            group.add(m);
        });

        return group;
    }

    // ─── BOUNDARY WALL ───
    buildBoundaryWall(dims, wallStyle, hasGate, gateStyle, materials) {
        const group = new THREE.Group();
        const { width, depth } = dims;
        const wallH = 2.2;
        const wallThick = 0.25;
        const offset = Math.max(width, depth) * 0.6 + 1.5;

        const wallMat = wallStyle === 'brick' ? materials.accent :
                        wallStyle === 'fence' ? materials.fence :
                        wallStyle === 'glass' ? materials.glassDark :
                        materials.boundary;

        // Four walls
        const frontWallW = offset * 2;
        const sideWallW = offset * 2;

        // Front wall (with gate opening)
        const gateW = 3.5;
        const leftFrontW = (frontWallW - gateW) / 2;

        if (wallStyle === 'fence') {
            // Metal fence with posts
            const postSpacing = 2.5;
            const numPosts = Math.floor(frontWallW / postSpacing);
            for (let i = 0; i <= numPosts; i++) {
                const px = -offset + i * postSpacing;
                if (Math.abs(px) < gateW / 2 + 0.5) continue; // Skip gate area
                const postGeo = new THREE.BoxGeometry(0.12, wallH, 0.12);
                const post = new THREE.Mesh(postGeo, wallMat);
                post.position.set(px, wallH / 2, offset);
                post.castShadow = true;
                group.add(post);
            }
            // Horizontal rails
            for (let railY of [0.3, wallH / 2, wallH - 0.3]) {
                const railGeo = new THREE.BoxGeometry(frontWallW - gateW - 1, 0.06, 0.06);
                const rail = new THREE.Mesh(railGeo, wallMat);
                rail.position.set(0, railY, offset);
                group.add(rail);
            }
        } else if (wallStyle === 'glass') {
            // Glass fence panels
            const panelW = 2.0;
            const numPanels = Math.floor((frontWallW - gateW) / panelW);
            for (let i = 0; i < numPanels; i++) {
                const px = -offset + gateW / 2 + 0.5 + i * panelW + panelW / 2;
                if (px > offset - 0.5) break;
                const panelGeo = new THREE.BoxGeometry(panelW - 0.1, wallH * 0.7, 0.04);
                const panel = new THREE.Mesh(panelGeo, wallMat);
                panel.position.set(px, wallH * 0.45, offset);
                group.add(panel);
                // Posts
                const postGeo = new THREE.BoxGeometry(0.1, wallH, 0.1);
                const post = new THREE.Mesh(postGeo, materials.steel);
                post.position.set(px - panelW / 2, wallH / 2, offset);
                group.add(post);
            }
        } else {
            // Solid wall (concrete/brick)
            // Left front section
            const leftGeo = new THREE.BoxGeometry(leftFrontW, wallH, wallThick);
            const leftWall = new THREE.Mesh(leftGeo, wallMat);
            leftWall.position.set(-offset + leftFrontW / 2, wallH / 2, offset);
            leftWall.castShadow = true; leftWall.receiveShadow = true;
            group.add(leftWall);

            // Right front section
            const rightWall = new THREE.Mesh(leftGeo, wallMat);
            rightWall.position.set(offset - leftFrontW / 2, wallH / 2, offset);
            rightWall.castShadow = true; rightWall.receiveShadow = true;
            group.add(rightWall);

            // Wall caps
            const capGeo = new THREE.BoxGeometry(leftFrontW, 0.15, wallThick + 0.1);
            [leftFrontW / 2 - offset, offset - leftFrontW / 2].forEach(cx => {
                const cap = new THREE.Mesh(capGeo, materials.trim);
                cap.position.set(cx, wallH + 0.075, offset);
                group.add(cap);
            });
        }

        // Side and back walls
        const sideGeo = new THREE.BoxGeometry(wallThick, wallH, sideWallW);
        const backGeo = new THREE.BoxGeometry(frontWallW, wallH, wallThick);

        if (wallStyle !== 'fence') {
            const leftSide = new THREE.Mesh(sideGeo, wallMat);
            leftSide.position.set(-offset, wallH / 2, 0);
            leftSide.castShadow = true;
            group.add(leftSide);

            const rightSide = new THREE.Mesh(sideGeo, wallMat);
            rightSide.position.set(offset, wallH / 2, 0);
            rightSide.castShadow = true;
            group.add(rightSide);

            const backWall = new THREE.Mesh(backGeo, wallMat);
            backWall.position.set(0, wallH / 2, -offset);
            backWall.castShadow = true;
            group.add(backWall);
        } else {
            // Fence sides
            for (let side of [-1, 1]) {
                const postSpacing = 2.5;
                const numPosts = Math.floor(sideWallW / postSpacing);
                for (let i = 0; i <= numPosts; i++) {
                    const pz = -offset + i * postSpacing;
                    const postGeo = new THREE.BoxGeometry(0.12, wallH, 0.12);
                    const post = new THREE.Mesh(postGeo, wallMat);
                    post.position.set(side * offset, wallH / 2, pz);
                    post.castShadow = true;
                    group.add(post);
                }
                for (let railY of [0.3, wallH / 2, wallH - 0.3]) {
                    const railGeo = new THREE.BoxGeometry(0.06, 0.06, sideWallW);
                    const rail = new THREE.Mesh(railGeo, wallMat);
                    rail.position.set(side * offset, railY, 0);
                    group.add(rail);
                }
            }
            // Back fence
            const numPosts = Math.floor(frontWallW / postSpacing);
            for (let i = 0; i <= numPosts; i++) {
                const px = -offset + i * postSpacing;
                const postGeo = new THREE.BoxGeometry(0.12, wallH, 0.12);
                const post = new THREE.Mesh(postGeo, wallMat);
                post.position.set(px, wallH / 2, -offset);
                post.castShadow = true;
                group.add(post);
            }
            for (let railY of [0.3, wallH / 2, wallH - 0.3]) {
                const railGeo = new THREE.BoxGeometry(frontWallW, 0.06, 0.06);
                const rail = new THREE.Mesh(railGeo, wallMat);
                rail.position.set(0, railY, -offset);
                group.add(rail);
            }
        }

        // Gate
        if (hasGate) {
            const gateGroup = this.buildGate(gateW, wallH, gateStyle, materials);
            gateGroup.position.set(0, 0, offset);
            group.add(gateGroup);
        }

        // Pillars at corners
        const pillarGeo = new THREE.BoxGeometry(0.4, wallH + 0.3, 0.4);
        const pillarMat = wallStyle === 'brick' ? materials.accent : materials.trim;
        [[-offset, offset], [offset, offset], [-offset, -offset], [offset, -offset]].forEach(([px, pz]) => {
            const pillar = new THREE.Mesh(pillarGeo, pillarMat);
            pillar.position.set(px, (wallH + 0.3) / 2, pz);
            pillar.castShadow = true;
            group.add(pillar);
        });

        return group;
    }

    buildGate(width, height, style, materials) {
        const group = new THREE.Group();
        const gateMat = materials.gate;

        if (style === 'sliding') {
            // Sliding gate - single panel
            const gateGeo = new THREE.BoxGeometry(width - 0.3, height - 0.4, 0.08);
            const gate = new THREE.Mesh(gateGeo, gateMat);
            gate.position.set(0, height / 2, 0);
            gate.castShadow = true;
            gate.name = 'gate';
            gate.userData = { type: 'gate', isOpen: false, closedX: 0 };
            group.add(gate);
            this.interactables.push(gate);

            // Horizontal bars
            for (let i = 0; i < 4; i++) {
                const barGeo = new THREE.BoxGeometry(width - 0.5, 0.05, 0.1);
                const bar = new THREE.Mesh(barGeo, materials.steel);
                bar.position.set(0, 0.5 + i * (height - 0.8) / 3, 0.06);
                group.add(bar);
            }
        } else if (style === 'swing') {
            // Two swing doors
            for (let side of [-1, 1]) {
                const doorW = (width - 0.3) / 2;
                const doorGeo = new THREE.BoxGeometry(doorW, height - 0.4, 0.08);
                const door = new THREE.Mesh(doorGeo, gateMat);
                door.position.set(side * doorW / 2, height / 2, 0);
                door.castShadow = true;
                door.name = 'gate';
                door.userData = { type: 'gate', isOpen: false, side: side };
                group.add(door);
                this.interactables.push(door);
            }
        } else if (style === 'modern') {
            // Modern horizontal slats
            const gateGeo = new THREE.BoxGeometry(width - 0.3, height - 0.4, 0.06);
            const gate = new THREE.Mesh(gateGeo, new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.2, metalness: 0.8 }));
            gate.position.set(0, height / 2, 0);
            gate.castShadow = true;
            gate.name = 'gate';
            gate.userData = { type: 'gate', isOpen: false };
            group.add(gate);
            this.interactables.push(gate);
        } else {
            // Wrought iron style
            const frameGeo = new THREE.BoxGeometry(width - 0.3, height - 0.4, 0.06);
            const frame = new THREE.Mesh(frameGeo, gateMat);
            frame.position.set(0, height / 2, 0);
            group.add(frame);

            // Vertical bars
            const numBars = 8;
            for (let i = 0; i < numBars; i++) {
                const barGeo = new THREE.CylinderGeometry(0.03, 0.03, height - 0.5, 6);
                const bar = new THREE.Mesh(barGeo, materials.fence);
                bar.position.set((i - numBars / 2 + 0.5) * (width / numBars), height / 2, 0.05);
                group.add(bar);
            }
        }

        return group;
    }


    // ─── ORIGINAL MODERN BUILDER (kept for reference) ───
    buildFloor(dims, floorIndex, totalFloors, floorHeight, thickness, materials, elements) {
        const group = new THREE.Group();
        const wallHeight = floorHeight - 0.3;

        if (dims.wingWidth) {
            group.add(this.buildLShapedWalls(dims, wallHeight, thickness, materials, elements, floorIndex));
        } else if (dims.courtyard) {
            group.add(this.buildCourtyardWalls(dims, wallHeight, thickness, materials, elements, floorIndex));
        } else {
            group.add(this.buildRectWalls(dims, wallHeight, thickness, materials, elements, floorIndex));
        }

        // Floor slab
        const slabGeo = new THREE.BoxGeometry(dims.width + 0.3, 0.28, dims.depth + 0.3);
        const slab = new THREE.Mesh(slabGeo, materials.trim);
        slab.position.y = wallHeight + 0.14;
        slab.castShadow = true; slab.receiveShadow = true;
        group.add(slab);

        return group;
    }

    buildCourtyardWalls(dims, height, thickness, materials, elements, floorIndex) {
        const group = new THREE.Group();
        const { width, depth, courtyard } = dims;
        const cw = courtyard;

        // Outer walls (U-shape with open courtyard)
        const wallSegments = [
            { w: width, h: height, t: thickness, x: 0, y: height/2, z: depth/2, ry: 0 },
            { w: width, h: height, t: thickness, x: 0, y: height/2, z: -depth/2, ry: 0 },
            { w: (depth - cw)/2, h: height, t: thickness, x: -width/2, y: height/2, z: 0, ry: Math.PI/2 },
            { w: (depth - cw)/2, h: height, t: thickness, x: width/2, y: height/2, z: -(depth + cw)/4, ry: Math.PI/2 },
            { w: (depth - cw)/2, h: height, t: thickness, x: width/2, y: height/2, z: (depth + cw)/4, ry: Math.PI/2 },
        ];

        wallSegments.forEach(seg => {
            const geo = new THREE.BoxGeometry(seg.w, seg.h, seg.t);
            const wall = new THREE.Mesh(geo, materials.wall);
            wall.position.set(seg.x, seg.y, seg.z);
            wall.rotation.y = seg.ry;
            wall.castShadow = true; wall.receiveShadow = true;
            group.add(wall);
        });

        // Central courtyard garden
        const gardenGeo = new THREE.PlaneGeometry(cw * 0.9, cw * 0.9);
        const garden = new THREE.Mesh(gardenGeo, materials.garden);
        garden.rotation.x = -Math.PI / 2;
        garden.position.set(0, 0.02, 0);
        garden.receiveShadow = true;
        group.add(garden);

        // Small tree in courtyard
        const treeH = 1.5;
        const trunkGeo = new THREE.CylinderGeometry(0.06, 0.08, treeH * 0.4, 6);
        const trunk = new THREE.Mesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5a3a1a }));
        trunk.position.set(0, treeH * 0.2, 0);
        group.add(trunk);
        const canopyGeo = new THREE.SphereGeometry(0.4, 8, 6);
        const canopy = new THREE.Mesh(canopyGeo, materials.garden);
        canopy.position.set(0, treeH * 0.4 + 0.3, 0);
        group.add(canopy);

        // Entrance
        if (elements.doors && floorIndex === 0) {
            const door = this.buildDoor(materials, elements.doorsDesign || 'modern', 1.3, 2.4);
            door.position.set(0, 0, depth / 2 + 0.05);
            group.add(door);
        }

        // Windows
        if (elements.windows) {
            const sides = [
                { face: 'front', z: depth/2, count: Math.floor(width/2.5) },
                { face: 'back', z: -depth/2, count: Math.floor(width/2.5) },
            ];
            sides.forEach(side => {
                for (let i = 0; i < side.count; i++) {
                    const wx = (i + 0.5) * (width / side.count) - width/2;
                    if (Math.abs(wx) < cw/2 + 0.5) continue;
                    this._addWindow(group, wx, 0.4, side.z, 0.9, 1.2, materials, elements.windowsDesign || 'modern');
                }
            });
        }

        // Balconies facing courtyard
        if (elements.balconies && floorIndex > 0) {
            const balcony = this.buildBalcony(cw * 0.8, 0.8, materials, elements.balconiesDesign || 'glass');
            balcony.position.set(0, 0.08, cw / 2 + 0.3);
            group.add(balcony);
        }

        return group;
    }

    buildRectWalls(dims, height, thickness, materials, elements, floorIndex) {
        const group = new THREE.Group();
        const { width, depth } = dims;

        this._addWallSection(group, width, height, thickness, 'front',
            elements.doors && floorIndex === 0, elements.windows, floorIndex, materials,
            0, height/2, depth/2, 0, elements);
        this._addWallSection(group, width, height, thickness, 'back',
            false, elements.windows, floorIndex, materials,
            0, height/2, -depth/2, 0, elements);
        this._addWallSection(group, depth, height, thickness, 'side',
            false, elements.windows, floorIndex, materials,
            -width/2, height/2, 0, Math.PI/2, elements);
        this._addWallSection(group, depth, height, thickness, 'side',
            false, elements.windows, floorIndex, materials,
            width/2, height/2, 0, Math.PI/2, elements);

        if (elements.doors && floorIndex === 0) {
            const porch = this.buildPorch(width * 0.5, materials, elements.porchDesign || 'covered');
            porch.position.set(0, 0, depth/2 + 1.0);
            group.add(porch);
        }

        if (elements.balconies && floorIndex > 0) {
            const balcony = this.buildBalcony(width * 0.55, 1.4, materials, elements.balconiesDesign || 'glass');
            balcony.position.set(0, 0.08, depth/2 + 0.7);
            group.add(balcony);
        }

        return group;
    }

    _addWallSection(group, width, height, thickness, face, hasDoor, hasWindows, floorIndex, materials, x, y, z, rotY, elements) {
        const wallGroup = new THREE.Group();

        const wallGeo = new THREE.BoxGeometry(width, height, thickness);
        const wall = new THREE.Mesh(wallGeo, materials.wall);
        wall.castShadow = true; wall.receiveShadow = true;
        wallGroup.add(wall);

        const bandGeo = new THREE.BoxGeometry(width, 0.18, thickness + 0.04);
        const band = new THREE.Mesh(bandGeo, materials.trim);
        band.position.y = height/2 - 0.09;
        band.castShadow = true;
        wallGroup.add(band);

        [-width/2 + 0.1, width/2 - 0.1].forEach(cx => {
            const stripGeo = new THREE.BoxGeometry(0.12, height, thickness + 0.04);
            const strip = new THREE.Mesh(stripGeo, materials.trim);
            strip.position.x = cx;
            wallGroup.add(strip);
        });

        if (hasDoor && face === 'front') {
            this._addDoor(wallGroup, height, thickness, materials, elements.doorsDesign || 'modern');
        }

        if (hasWindows) {
            this._addWindows(wallGroup, width, height, thickness, face, hasDoor, floorIndex, materials, elements);
        }

        wallGroup.position.set(x, y, z);
        wallGroup.rotation.y = rotY;
        group.add(wallGroup);
    }

    _addDoor(wallGroup, height, thickness, materials, design) {
        const doorWidth = design === 'french' ? 1.6 : (design === 'sliding' ? 1.8 : 1.3);
        const doorHeight = design === 'french' ? 2.6 : 2.4;

        const frameOuter = new THREE.BoxGeometry(doorWidth + 0.25, doorHeight + 0.15, thickness + 0.12);
        const frameOuterMesh = new THREE.Mesh(frameOuter, materials.frame);
        frameOuterMesh.position.set(0, -height/2 + doorHeight/2, 0);
        wallGroup.add(frameOuterMesh);

        if (design === 'french') {
            // French doors - double panels with glass
            for (let side of [-1, 1]) {
                const panelGeo = new THREE.BoxGeometry(doorWidth/2 - 0.05, doorHeight, 0.06);
                const panel = new THREE.Mesh(panelGeo, materials.doorMat);
                panel.position.set(side * doorWidth/4, -height/2 + doorHeight/2, 0.04);
                panel.castShadow = true;
                wallGroup.add(panel);
                // Glass insert
                const glassGeo = new THREE.BoxGeometry(doorWidth/2 - 0.2, doorHeight * 0.6, 0.04);
                const glass = new THREE.Mesh(glassGeo, materials.glassDark);
                glass.position.set(side * doorWidth/4, -height/2 + doorHeight/2 + 0.2, 0.07);
                wallGroup.add(glass);
            }
        } else if (design === 'sliding') {
            const panelGeo = new THREE.BoxGeometry(doorWidth, doorHeight, 0.06);
            const panel = new THREE.Mesh(panelGeo, new THREE.MeshStandardMaterial({ color: 0x3a3a4a, roughness: 0.2, metalness: 0.7 }));
            panel.position.set(0, -height/2 + doorHeight/2, 0.04);
            panel.castShadow = true;
            wallGroup.add(panel);
        } else {
            // Modern / Classic
            const doorGeo = new THREE.BoxGeometry(doorWidth, doorHeight, 0.08);
            const doorMesh = new THREE.Mesh(doorGeo, materials.doorMat);
            doorMesh.position.set(0, -height/2 + doorHeight/2, 0.04);
            doorMesh.castShadow = true;
            doorMesh.name = 'door';
            doorMesh.userData = { type: 'door', isOpen: false, closedZ: 0.04 };
            wallGroup.add(doorMesh);
            this.interactables.push(doorMesh);
        }

        // Handle
        const handleGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.3, 8);
        const handle = new THREE.Mesh(handleGeo, materials.steel);
        handle.rotation.z = Math.PI/2;
        handle.position.set(doorWidth/2 - 0.2, -height/2 + doorHeight/2, 0.12);
        wallGroup.add(handle);

        // Step
        const stepGeo = new THREE.BoxGeometry(doorWidth + 0.5, 0.12, 0.5);
        const step = new THREE.Mesh(stepGeo, materials.path);
        step.position.set(0, -height/2 + 0.06, 0.25);
        step.castShadow = true;
        wallGroup.add(step);

        // Canopy
        const canopyGeo = new THREE.BoxGeometry(doorWidth + 0.8, 0.12, 0.8);
        const canopy = new THREE.Mesh(canopyGeo, materials.accent);
        canopy.position.set(0, -height/2 + doorHeight + 0.2, 0.3);
        canopy.castShadow = true;
        wallGroup.add(canopy);
    }

    _addWindows(wallGroup, width, height, thickness, face, hasDoor, floorIndex, materials, elements) {
        const design = elements.windowsDesign || 'modern';
        const windowCount = Math.max(1, Math.floor(width / 2.8));
        const wW = design === 'floor' ? 1.2 : (design === 'bay' ? 1.1 : (face === 'front' ? 1.0 : 0.85));
        const wH = design === 'floor' ? 2.0 : (floorIndex === 0 ? 1.2 : 1.4);
        const spacing = width / (windowCount + 1);

        for (let i = 0; i < windowCount; i++) {
            const wx = (i + 1) * spacing - width/2;
            if (hasDoor && face === 'front' && Math.abs(wx) < 1.0) continue;
            const wy = design === 'floor' ? 0.0 : (floorIndex === 0 ? 0.4 : 0.2);
            this._addWindow(wallGroup, wx, wy, 0, wW, wH, materials, design);
        }
    }

    _addWindow(wallGroup, x, y, z, wW, wH, materials, design, isSide = false) {
        // Frame
        const fGeo = new THREE.BoxGeometry(wW + 0.18, wH + 0.18, 0.15);
        const fMesh = new THREE.Mesh(fGeo, materials.frame);
        fMesh.position.set(x, y, z);
        wallGroup.add(fMesh);

        if (design === 'arched') {
            const archShape = new THREE.Shape();
            archShape.moveTo(-wW/2, -wH/2);
            archShape.lineTo(-wW/2, 0);
            archShape.absarc(0, 0, wW/2, Math.PI, 0, true);
            archShape.lineTo(wW/2, -wH/2);
            archShape.lineTo(-wW/2, -wH/2);
            const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 0.05, bevelEnabled: false });
            const arch = new THREE.Mesh(archGeo, materials.glass);
            arch.position.set(x, y + wH/2, z + 0.05);
            wallGroup.add(arch);
        } else if (design === 'bay') {
            // Bay window protrusion
            const bayGeo = new THREE.BoxGeometry(wW, wH, 0.4);
            const bay = new THREE.Mesh(bayGeo, materials.glass);
            bay.position.set(x, y, z + (isSide ? 0 : 0.25));
            wallGroup.add(bay);
            // Bay roof
            const bayRoofGeo = new THREE.BoxGeometry(wW + 0.2, 0.08, 0.6);
            const bayRoof = new THREE.Mesh(bayRoofGeo, materials.trim);
            bayRoof.position.set(x, y + wH/2 + 0.04, z + (isSide ? 0 : 0.25));
            wallGroup.add(bayRoof);
        } else {
            const glassGeo = new THREE.BoxGeometry(wW, wH, 0.05);
            const glassMesh = new THREE.Mesh(glassGeo, materials.glass);
            glassMesh.position.set(x, y, z + 0.05);
            glassMesh.name = 'window';
            glassMesh.userData = { type: 'window', isOpen: false };
            wallGroup.add(glassMesh);
            this.interactables.push(glassMesh);
        }

        // Sill
        const sillGeo = new THREE.BoxGeometry(wW + 0.35, 0.1, 0.32);
        const sill = new THREE.Mesh(sillGeo, materials.trim);
        sill.position.set(x, y - wH/2 - 0.05, z + 0.16);
        sill.castShadow = true;
        wallGroup.add(sill);

        // Mullions for larger windows
        if (wW > 0.9 && design !== 'arched') {
            const mullionH = new THREE.BoxGeometry(wW, 0.04, 0.06);
            const mullionV = new THREE.BoxGeometry(0.04, wH, 0.06);
            [mullionH, mullionV].forEach(geo => {
                const m = new THREE.Mesh(geo, materials.frame);
                m.position.set(x, y, z + 0.08);
                wallGroup.add(m);
            });
        }
    }

    buildLShapedWalls(dims, height, thickness, materials, elements, floorIndex) {
        const group = new THREE.Group();
        const { width, depth, wingWidth, wingDepth } = dims;
        const mainWalls = this.buildRectWalls({ width: width - wingWidth, depth }, height, thickness, materials, elements, floorIndex);
        mainWalls.position.x = wingWidth / 2;
        group.add(mainWalls);
        const wingWalls = this.buildRectWalls({ width: wingWidth, depth: wingDepth }, height, thickness, materials, { ...elements, doors: false }, floorIndex);
        wingWalls.position.set(-width/2 + wingWidth/2, 0, depth/2 - wingDepth/2);
        group.add(wingWalls);
        const connectGeo = new THREE.BoxGeometry(thickness, height, depth - wingDepth);
        const connectWall = new THREE.Mesh(connectGeo, materials.wall);
        connectWall.position.set(-width/2 + wingWidth, height/2, -wingDepth/2);
        connectWall.castShadow = true;
        group.add(connectWall);
        return group;
    }

    buildDoor(materials, design, width, height) {
        const group = new THREE.Group();
        const doorGeo = new THREE.BoxGeometry(width, height, 0.08);
        const doorMesh = new THREE.Mesh(doorGeo, materials.doorMat);
        doorMesh.castShadow = true;
        doorMesh.name = 'door';
        doorMesh.userData = { type: 'door', isOpen: false, closedZ: 0 };
        group.add(doorMesh);
        this.interactables.push(doorMesh);

        // Handle
        const handleGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.3, 8);
        const handle = new THREE.Mesh(handleGeo, materials.steel);
        handle.rotation.z = Math.PI/2;
        handle.position.set(width/2 - 0.2, 0, 0.08);
        group.add(handle);

        return group;
    }

    buildPorch(width, materials, design) {
        const group = new THREE.Group();

        if (design === 'open') {
            // Simple open porch
            const platformGeo = new THREE.BoxGeometry(width + 0.5, 0.15, 2.0);
            const platform = new THREE.Mesh(platformGeo, materials.path);
            platform.position.y = 0.075;
            platform.castShadow = true; platform.receiveShadow = true;
            group.add(platform);
        } else if (design === 'veranda') {
            // Veranda with railings
            const platformGeo = new THREE.BoxGeometry(width + 1.0, 0.15, 3.0);
            const platform = new THREE.Mesh(platformGeo, materials.path);
            platform.position.y = 0.075;
            platform.castShadow = true; platform.receiveShadow = true;
            group.add(platform);

            // Railings
            const railGeo = new THREE.BoxGeometry(width + 1.0, 0.9, 0.06);
            const rail = new THREE.Mesh(railGeo, materials.railing);
            rail.position.set(0, 0.6, 1.5);
            group.add(rail);

            for (let px of [-width/2, 0, width/2]) {
                const postGeo = new THREE.BoxGeometry(0.06, 0.9, 0.06);
                const post = new THREE.Mesh(postGeo, materials.railing);
                post.position.set(px, 0.6, 1.5);
                group.add(post);
            }
        } else {
            // Covered porch (default)
            const platformGeo = new THREE.BoxGeometry(width + 0.5, 0.2, 2.0);
            const platform = new THREE.Mesh(platformGeo, materials.path);
            platform.position.y = 0.1;
            platform.castShadow = true; platform.receiveShadow = true;
            group.add(platform);

            for (let cx of [-width/2 * 0.7, width/2 * 0.7]) {
                const colGeo = new THREE.CylinderGeometry(0.1, 0.12, 3.0, 12);
                const col = new THREE.Mesh(colGeo, materials.trim);
                col.position.set(cx, 1.7, 0.8);
                col.castShadow = true;
                group.add(col);
                const capGeo = new THREE.BoxGeometry(0.3, 0.12, 0.3);
                const cap = new THREE.Mesh(capGeo, materials.trim);
                cap.position.set(cx, 3.26, 0.8);
                group.add(cap);
            }

            const beamGeo = new THREE.BoxGeometry(width + 0.5, 0.15, 0.22);
            const beam = new THREE.Mesh(beamGeo, materials.trim);
            beam.position.set(0, 3.3, 0.8);
            beam.castShadow = true;
            group.add(beam);
        }

        return group;
    }

    buildBalcony(width, depth, materials, design) {
        const group = new THREE.Group();

        const floorGeo = new THREE.BoxGeometry(width, 0.18, depth);
        const floor = new THREE.Mesh(floorGeo, materials.balcony);
        floor.castShadow = true; floor.receiveShadow = true;
        group.add(floor);

        const railH = 1.0;

        if (design === 'glass') {
            const frontGlassGeo = new THREE.BoxGeometry(width - 0.15, railH * 0.8, 0.025);
            const frontGlass = new THREE.Mesh(frontGlassGeo, materials.glassDark);
            frontGlass.position.set(0, railH * 0.5, depth/2 - 0.05);
            group.add(frontGlass);
        } else if (design === 'metal') {
            for (let px of [-width/2 + 0.1, -width/4, 0, width/4, width/2 - 0.1]) {
                const postGeo = new THREE.BoxGeometry(0.04, railH, 0.04);
                const post = new THREE.Mesh(postGeo, materials.railing);
                post.position.set(px, railH/2, depth/2);
                group.add(post);
            }
        } else if (design === 'concrete') {
            const parapetGeo = new THREE.BoxGeometry(width, railH * 0.7, 0.15);
            const parapet = new THREE.Mesh(parapetGeo, materials.wall);
            parapet.position.set(0, railH * 0.4, depth/2);
            group.add(parapet);
        } else if (design === 'planter') {
            const planterGeo = new THREE.BoxGeometry(width, 0.4, 0.3);
            const planter = new THREE.Mesh(planterGeo, materials.wall);
            planter.position.set(0, 0.25, depth/2 - 0.1);
            group.add(planter);
            // Plants
            for (let px of [-width/3, 0, width/3]) {
                const plantGeo = new THREE.SphereGeometry(0.15, 6, 4);
                const plant = new THREE.Mesh(plantGeo, materials.garden);
                plant.position.set(px, 0.5, depth/2 - 0.1);
                group.add(plant);
            }
        }

        const topRailGeo = new THREE.BoxGeometry(width, 0.06, 0.06);
        const topRail = new THREE.Mesh(topRailGeo, materials.steel);
        topRail.position.set(0, railH, depth/2);
        group.add(topRail);

        for (let px of [-width/2, width/2]) {
            const postGeo = new THREE.BoxGeometry(0.06, railH, 0.06);
            const post = new THREE.Mesh(postGeo, materials.steel);
            post.position.set(px, railH/2, depth/2);
            group.add(post);
        }

        return group;
    }

    buildRooftop(dims, totalFloors, floorHeight, materials, showFeatures) {
        const group = new THREE.Group();
        const yPos = totalFloors * floorHeight + 0.14;
        const { width, depth } = dims;

        const roofGeo = new THREE.BoxGeometry(width + 0.6, 0.25, depth + 0.6);
        const roof = new THREE.Mesh(roofGeo, materials.roof);
        roof.position.set(0, yPos + 0.125, 0);
        roof.castShadow = true; roof.receiveShadow = true;
        group.add(roof);

        const parapetH = 0.7;
        const sides = [
            { geo: new THREE.BoxGeometry(width + 0.6, parapetH, 0.18), pos: [0, yPos + 0.25 + parapetH/2, (depth + 0.6)/2] },
            { geo: new THREE.BoxGeometry(width + 0.6, parapetH, 0.18), pos: [0, yPos + 0.25 + parapetH/2, -(depth + 0.6)/2] },
            { geo: new THREE.BoxGeometry(0.18, parapetH, depth + 0.6), pos: [(width + 0.6)/2, yPos + 0.25 + parapetH/2, 0] },
            { geo: new THREE.BoxGeometry(0.18, parapetH, depth + 0.6), pos: [-(width + 0.6)/2, yPos + 0.25 + parapetH/2, 0] }
        ];
        sides.forEach(({ geo, pos }) => {
            const m = new THREE.Mesh(geo, materials.trim);
            m.position.set(...pos);
            m.castShadow = true;
            group.add(m);
        });

        if (showFeatures) {
            const featureType = this.rng.nextInt(0, 2);
            if (featureType === 0) {
                for (let row = 0; row < 2; row++) {
                    for (let col = 0; col < 3; col++) {
                        const panelGeo = new THREE.BoxGeometry(width * 0.22, 0.04, depth * 0.18);
                        const panel = new THREE.Mesh(panelGeo, new THREE.MeshStandardMaterial({ color: 0x1a1a3a, roughness: 0.1, metalness: 0.85 }));
                        panel.position.set((col - 1) * width * 0.25, yPos + 0.35, (row - 0.5) * depth * 0.25);
                        panel.rotation.x = 0.2;
                        panel.castShadow = true;
                        group.add(panel);
                    }
                }
            } else if (featureType === 1) {
                const lawnGeo = new THREE.BoxGeometry(width * 0.7, 0.12, depth * 0.7);
                const lawn = new THREE.Mesh(lawnGeo, materials.garden);
                lawn.position.set(0, yPos + 0.31, 0);
                group.add(lawn);
                for (let i = 0; i < 5; i++) {
                    const shrubGeo = new THREE.SphereGeometry(0.2 + this.rng.next() * 0.15, 8, 6);
                    const shrub = new THREE.Mesh(shrubGeo, materials.garden);
                    shrub.position.set((this.rng.next() - 0.5) * width * 0.5, yPos + 0.5, (this.rng.next() - 0.5) * depth * 0.5);
                    group.add(shrub);
                }
            } else {
                const pergolaW = width * 0.5;
                const pergolaD = depth * 0.5;
                const pergolaY = yPos + 0.8;
                [[pergolaW/2, -pergolaD/2], [-pergolaW/2, -pergolaD/2], [pergolaW/2, pergolaD/2], [-pergolaW/2, pergolaD/2]].forEach(([px, pz]) => {
                    const postGeo = new THREE.BoxGeometry(0.1, 0.8, 0.1);
                    const post = new THREE.Mesh(postGeo, materials.trim);
                    post.position.set(px, pergolaY, pz);
                    group.add(post);
                });
                for (let i = -2; i <= 2; i++) {
                    const beamGeo = new THREE.BoxGeometry(pergolaW + 0.2, 0.07, 0.07);
                    const beam = new THREE.Mesh(beamGeo, materials.trim);
                    beam.position.set(0, pergolaY + 0.4, i * pergolaD * 0.22);
                    group.add(beam);
                }
            }
        }

        const acGeo = new THREE.BoxGeometry(0.7, 0.5, 0.5);
        const acMesh = new THREE.Mesh(acGeo, materials.steel);
        acMesh.position.set(width * 0.3, yPos + 0.5, depth * 0.3);
        acMesh.castShadow = true;
        group.add(acMesh);

        return group;
    }

    buildGarage(dims, materials, design) {
        const group = new THREE.Group();
        const { width, depth } = dims;
        const isDouble = design === 'double';
        const gW = isDouble ? 5.5 : 3.4;
        const gD = 4.5; const gH = 2.8;
        const gX = width/2 + gW/2 + 0.6;

        if (design === 'portico') {
            // Car portico - open shelter
            const roofGeo = new THREE.BoxGeometry(gW + 1, 0.15, gD + 1);
            const roof = new THREE.Mesh(roofGeo, materials.trim);
            roof.position.set(gX, gH + 0.1, 0);
            roof.castShadow = true;
            group.add(roof);

            for (let px of [gX - gW/2, gX + gW/2]) {
                const colGeo = new THREE.CylinderGeometry(0.12, 0.15, gH + 0.2, 8);
                const col = new THREE.Mesh(colGeo, materials.trim);
                col.position.set(px, gH/2, gD/2);
                group.add(col);
                const col2 = col.clone();
                col2.position.set(px, gH/2, -gD/2);
                group.add(col2);
            }
        } else {
            // Enclosed garage
            const backGeo = new THREE.BoxGeometry(gW, gH, 0.18);
            const back = new THREE.Mesh(backGeo, materials.wall);
            back.position.set(gX, gH/2, -gD/2);
            back.castShadow = true;
            group.add(back);

            [[gX + gW/2, 0], [gX - gW/2, 0]].forEach(([sx]) => {
                const sideGeo = new THREE.BoxGeometry(0.18, gH, gD);
                const side = new THREE.Mesh(sideGeo, materials.wall);
                side.position.set(sx, gH/2, 0);
                side.castShadow = true;
                group.add(side);
            });

            const doorGeo = new THREE.BoxGeometry(gW - 0.25, gH - 0.3, 0.07);
            const garageDoor = new THREE.Mesh(doorGeo, new THREE.MeshStandardMaterial({ color: 0x4a4a5a, roughness: 0.28, metalness: 0.65 }));
            garageDoor.position.set(gX, gH/2, gD/2);
            garageDoor.castShadow = true;
            garageDoor.name = 'garageDoor';
            garageDoor.userData = { type: 'garageDoor', isOpen: false, closedY: gH/2 };
            group.add(garageDoor);
            this.interactables.push(garageDoor);

            for (let i = 0; i < 4; i++) {
                const panelGeo = new THREE.BoxGeometry(gW - 0.35, 0.04, 0.08);
                const panel = new THREE.Mesh(panelGeo, materials.steel);
                panel.position.set(gX, 0.6 + i * 0.58, gD/2 + 0.04);
                group.add(panel);
            }

            const roofGeo = new THREE.BoxGeometry(gW + 0.5, 0.2, gD + 0.5);
            const roofMesh = new THREE.Mesh(roofGeo, materials.roof);
            roofMesh.position.set(gX, gH + 0.1, 0);
            roofMesh.castShadow = true;
            group.add(roofMesh);
        }

        const driveMat = new THREE.MeshStandardMaterial({ color: 0x2a2c35, roughness: 0.95 });
        const driveGeo = new THREE.BoxGeometry(gW, 0.05, 3.5);
        const drive = new THREE.Mesh(driveGeo, driveMat);
        drive.position.set(gX, 0.025, gD/2 + 1.75);
        group.add(drive);

        return group;
    }

    buildGarden(dims, scale, materials, design) {
        const group = new THREE.Group();
        const { width, depth } = dims;

        if (design === 'central') {
            // Central courtyard garden (for large plots)
            const lawnGeo = new THREE.PlaneGeometry(width * 0.4, depth * 0.4);
            const lawn = new THREE.Mesh(lawnGeo, new THREE.MeshStandardMaterial({ color: 0x2a6a2a, roughness: 0.95 }));
            lawn.rotation.x = -Math.PI/2;
            lawn.position.set(0, 0.03, 0);
            lawn.receiveShadow = true;
            group.add(lawn);

            // Central fountain or feature
            const fountainBaseGeo = new THREE.CylinderGeometry(0.5, 0.6, 0.3, 12);
            const fountainBase = new THREE.Mesh(fountainBaseGeo, materials.stone);
            fountainBase.position.set(0, 0.15, 0);
            group.add(fountainBase);

            const fountainTopGeo = new THREE.SphereGeometry(0.3, 8, 6);
            const fountainTop = new THREE.Mesh(fountainTopGeo, materials.glass);
            fountainTop.position.set(0, 0.5, 0);
            group.add(fountainTop);

            // Surrounding plants
            for (let i = 0; i < 8; i++) {
                const angle = (i / 8) * Math.PI * 2;
                const r = width * 0.15;
                const px = Math.cos(angle) * r;
                const pz = Math.sin(angle) * r;
                const shrubGeo = new THREE.SphereGeometry(0.2 + this.rng.next() * 0.1, 6, 4);
                const shrub = new THREE.Mesh(shrubGeo, materials.garden);
                shrub.position.set(px, 0.2, pz);
                group.add(shrub);
            }
        } else if (design === 'backyard') {
            const lawnGeo = new THREE.PlaneGeometry(width * 1.5, depth * 0.8);
            const lawn = new THREE.Mesh(lawnGeo, new THREE.MeshStandardMaterial({ color: 0x2a6a2a, roughness: 0.95 }));
            lawn.rotation.x = -Math.PI/2;
            lawn.position.set(0, 0.03, -depth * 0.6);
            lawn.receiveShadow = true;
            group.add(lawn);

            // Trees in backyard
            for (let i = 0; i < 5; i++) {
                const tx = (this.rng.next() - 0.5) * width;
                const tz = -depth * 0.4 - this.rng.next() * depth * 0.5;
                const treeH = 2 + this.rng.next() * 1.5;
                const trunkGeo = new THREE.CylinderGeometry(0.08, 0.12, treeH * 0.35, 8);
                const trunk = new THREE.Mesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5a3a1a }));
                trunk.position.set(tx, treeH * 0.175, tz);
                group.add(trunk);
                const canopyGeo = new THREE.SphereGeometry(0.4 + this.rng.next() * 0.3, 8, 6);
                const canopy = new THREE.Mesh(canopyGeo, materials.garden);
                canopy.position.set(tx, treeH * 0.4 + 0.3, tz);
                group.add(canopy);
            }
        } else if (design === 'pool') {
            // Swimming pool
            const poolGeo = new THREE.BoxGeometry(width * 0.5, 0.3, depth * 0.4);
            const poolMat = new THREE.MeshStandardMaterial({ color: 0x2080a0, roughness: 0.1, metalness: 0.3 });
            const pool = new THREE.Mesh(poolGeo, poolMat);
            pool.position.set(width * 0.3, 0.15, depth * 0.5);
            group.add(pool);

            // Pool deck
            const deckGeo = new THREE.BoxGeometry(width * 0.6, 0.05, depth * 0.5);
            const deck = new THREE.Mesh(deckGeo, materials.path);
            deck.position.set(width * 0.3, 0.025, depth * 0.5);
            group.add(deck);

            // Pool chairs
            for (let i = 0; i < 2; i++) {
                const chairGeo = new THREE.BoxGeometry(0.6, 0.4, 1.2);
                const chair = new THREE.Mesh(chairGeo, materials.trim);
                chair.position.set(width * 0.15 + i * 1.0, 0.2, depth * 0.7);
                group.add(chair);
            }
        } else {
            // Front garden (default)
            const lawnGeo = new THREE.PlaneGeometry(width * 1.8, depth * 1.2);
            const lawn = new THREE.Mesh(lawnGeo, new THREE.MeshStandardMaterial({ color: 0x2a6a2a, roughness: 0.95 }));
            lawn.rotation.x = -Math.PI/2;
            lawn.position.set(-width * 0.3, 0.03, depth * 0.7 + 1);
            lawn.receiveShadow = true;
            group.add(lawn);

            const pathGeo = new THREE.BoxGeometry(1.0, 0.05, 2.5);
            const path = new THREE.Mesh(pathGeo, materials.path);
            path.position.set(0, 0.025, depth/2 + 2.5);
            path.receiveShadow = true;
            group.add(path);

            const treePositions = [];
            for (let i = 0; i < 7; i++) {
                const tx = (this.rng.next() - 0.5) * width * 1.5;
                const tz = depth + 1 + this.rng.next() * 3;
                treePositions.push([tx, tz]);
            }
            treePositions.forEach(([tx, tz]) => {
                const treeH = 2.5 + this.rng.next() * 2;
                const trunkGeo = new THREE.CylinderGeometry(0.08, 0.12, treeH * 0.35, 8);
                const trunk = new THREE.Mesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5a3a1a }));
                trunk.position.set(tx, treeH * 0.175, tz);
                trunk.castShadow = true;
                group.add(trunk);
                const canopyGeo = new THREE.SphereGeometry(0.5 + this.rng.next() * 0.5, 10, 8);
                const canopy = new THREE.Mesh(canopyGeo, new THREE.MeshStandardMaterial({
                    color: new THREE.Color().setHSL(0.28 + this.rng.next() * 0.08, 0.55, 0.28), roughness: 0.95
                }));
                canopy.position.set(tx, treeH * 0.35 + treeH * 0.4, tz);
                canopy.castShadow = true;
                group.add(canopy);
            });

            for (let i = 0; i < 5; i++) {
                const sx = (this.rng.next() - 0.5) * width * 0.8 + width * 0.2;
                const sz = depth/2 + this.rng.next() * 1.5 + 0.5;
                const shrubGeo = new THREE.SphereGeometry(0.22 + this.rng.next() * 0.15, 8, 6);
                const shrub = new THREE.Mesh(shrubGeo, materials.garden);
                shrub.position.set(sx, 0.22, sz);
                shrub.castShadow = true;
                group.add(shrub);
            }

            for (let i = 0; i < 4; i++) {
                const lightPostGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8);
                const lightPost = new THREE.Mesh(lightPostGeo, materials.steel);
                const lx = (i % 2 === 0 ? -1 : 1) * width * 0.3;
                const lz = depth/2 + (i < 2 ? 1 : 2);
                lightPost.position.set(lx, 0.4, lz);
                group.add(lightPost);
                const lampGeo = new THREE.SphereGeometry(0.08, 8, 6);
                const lamp = new THREE.Mesh(lampGeo, new THREE.MeshStandardMaterial({ color: 0xffeeaa, emissive: 0xffcc44, emissiveIntensity: 0.5 }));
                lamp.position.set(lx, 0.85, lz);
                group.add(lamp);
            }
        }

        return group;
    }

    estimateTriangles(object) {
        let count = 0;
        object.traverse(child => {
            if (child.isMesh && child.geometry) {
                const geo = child.geometry;
                if (geo.index) count += geo.index.count / 3;
                else if (geo.attributes.position) count += geo.attributes.position.count / 3;
            }
        });
        return Math.floor(count);
    }
}


// ═══════════════════════════════════════════════════════════════
// STUDIO ENGINE — Enhanced Three.js scene with Drag & Drop
// ═══════════════════════════════════════════════════════════════
class StudioEngine {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) return;

        this.scene = null; this.camera = null; this.renderer = null;
        this.controls = null; this.houseGroup = null;
        this.animationId = null; this.isVisible = true;
        this.houseGenerator = new ModernHouseGenerator();
        this.interactables = [];
        this.isNightMode = false;
        // Always start in day mode regardless of any saved state
        document.getElementById('day-night-toggle')?.classList.remove('night-mode');
        this.dirLight = null; this.ambientLight = null;
        this.interiorLights = [];

        this.frameCount = 0; this.lastTime = performance.now(); this.fps = 60; this.triangleCount = 0;
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        this.placedObjects = [];
        this.isDragging = false;
        this.draggedObject = null;
        this.dragOffset = new THREE.Vector3();

        this.init();
    }

    init() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0d1018);
        this.scene.fog = new THREE.FogExp2(0x0d1018, 0.018);

        const aspect = this.canvas.clientWidth / Math.max(this.canvas.clientHeight, 1);
        this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 500);
        this.camera.position.set(25, 20, 25);

        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
        this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.1;

        this.controls = new OrbitControls(this.camera, this.canvas);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.06;
        this.controls.maxPolarAngle = Math.PI / 2.05;
        this.controls.minDistance = 4; this.controls.maxDistance = 80;
        this.controls.target.set(0, 3, 0);

        this.setupLighting();
        this.createGround();
        // Always ensure day mode on startup
        this.isNightMode = false;

        const gridHelper = new THREE.GridHelper(80, 80, 0x00f2ff, 0x181c28);
        gridHelper.position.y = 0.005;
        this.scene.add(gridHelper);

        this.updateHouse(AppState.getInstance().getConfig());

        window.addEventListener('resize', () => this.onResize());
        document.addEventListener('visibilitychange', () => {
            this.isVisible = !document.hidden;
            if (this.isVisible) { this.lastTime = performance.now(); this.animate(); }
        });
        window.addEventListener('configChanged', (e) => this.updateHouse(e.detail.config));

        // Canvas interactions
        this.canvas.addEventListener('click', (e) => this.onCanvasClick(e));
        this.canvas.addEventListener('mousemove', (e) => this.onCanvasMouseMove(e));

        // Drag & Drop from palette
        this.setupDragDrop();

        this.animate();
    }

    setupLighting() {
        this.ambientLight = new THREE.AmbientLight(0xc8d8f0, 0.6);
        this.scene.add(this.ambientLight);

        this.dirLight = new THREE.DirectionalLight(0xfff5e0, 1.4);
        this.dirLight.position.set(15, 28, 15);
        this.dirLight.castShadow = true;
        this.dirLight.shadow.mapSize.width = 2048;
        this.dirLight.shadow.mapSize.height = 2048;
        this.dirLight.shadow.camera.near = 0.5;
        this.dirLight.shadow.camera.far = 80;
        this.dirLight.shadow.camera.left = -40;
        this.dirLight.shadow.camera.right = 40;
        this.dirLight.shadow.camera.top = 40;
        this.dirLight.shadow.camera.bottom = -40;
        this.dirLight.shadow.bias = -0.001;
        this.scene.add(this.dirLight);

        const fillLight = new THREE.DirectionalLight(0x8090b8, 0.35);
        fillLight.position.set(-15, 10, -15);
        this.scene.add(fillLight);

        const rimLight = new THREE.DirectionalLight(0x00f2ff, 0.2);
        rimLight.position.set(0, 5, -20);
        this.scene.add(rimLight);

        const warmPos = [[0, 2, 0], [3, 2, 2], [-3, 2, -2]];
        warmPos.forEach(([x, y, z]) => {
            const light = new THREE.PointLight(0xffaa44, 0, 12);
            light.position.set(x, y, z);
            this.scene.add(light);
            this.interiorLights.push(light);
        });
    }

    createGround() {
        const geometry = new THREE.PlaneGeometry(200, 200);
        const material = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 1, metalness: 0 });
        const ground = new THREE.Mesh(geometry, material);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        ground.name = 'ground';
        this.scene.add(ground);
    }

    setNightMode(isNight) {
        this.isNightMode = isNight;
        if (isNight) {
            this.scene.background = new THREE.Color(0x060810);
            this.scene.fog = new THREE.FogExp2(0x060810, 0.02);
            this.ambientLight.color.set(0x1a2040); this.ambientLight.intensity = 0.25;
            this.dirLight.color.set(0x3050a0); this.dirLight.intensity = 0.3;
            this.interiorLights.forEach(l => { l.intensity = 1.5; });
        } else {
            this.scene.background = new THREE.Color(0x0d1018);
            this.scene.fog = new THREE.FogExp2(0x0d1018, 0.018);
            this.ambientLight.color.set(0xc8d8f0); this.ambientLight.intensity = 0.6;
            this.dirLight.color.set(0xfff5e0); this.dirLight.intensity = 1.4;
            this.interiorLights.forEach(l => { l.intensity = 0; });
        }
    }

    updateHouse(config) {
        // Clear existing house
        if (this.houseGroup) {
            this.houseGroup.traverse(child => {
                if (child.isMesh) {
                    child.geometry?.dispose();
                    if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                    else child.material?.dispose();
                }
            });
            this.scene.remove(this.houseGroup);
        }
        // Clear placed objects
        this.placedObjects.forEach(obj => {
            obj.traverse(child => {
                if (child.isMesh) {
                    child.geometry?.dispose();
                    if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                    else child.material?.dispose();
                }
            });
            this.scene.remove(obj);
        });
        this.placedObjects = [];

        this.interactables = [];
        const result = this.houseGenerator.generate(this.scene, config);
        this.houseGroup = result.group;
        this.triangleCount = result.triangleCount;
        this.interactables = result.interactables;
        this.updateMetrics();

        // Re-add placed objects from config
        if (config.placedElements) {
            config.placedElements.forEach(el => {
                this.createPlacedObject(el.element, el.design, new THREE.Vector3(el.x, el.y, el.z));
            });
        }

        const designIdEl = document.getElementById('design-id');
        if (designIdEl) designIdEl.textContent = `#${String(config.designSeed).padStart(3, '0')}`;
        const styleEl = document.getElementById('style-display');
        if (styleEl) styleEl.textContent = config.houseStyle ? config.houseStyle.charAt(0).toUpperCase() + config.houseStyle.slice(1) : 'Modern';
    }

    // ─── DRAG & DROP FROM PALETTE ───
    setupDragDrop() {
        // Create an invisible flat plane mesh at y=0.01 for accurate raycasting during drop
        const dragPlaneGeo = new THREE.PlaneGeometry(400, 400);
        const dragPlaneMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
        this.dragPlaneMesh = new THREE.Mesh(dragPlaneGeo, dragPlaneMat);
        this.dragPlaneMesh.rotation.x = -Math.PI / 2;
        this.dragPlaneMesh.position.y = 0.01;
        this.dragPlaneMesh.name = 'dragPlane';
        this.scene.add(this.dragPlaneMesh);

        const paletteItems = document.querySelectorAll('.palette-item');
        const canvasWrapper = document.getElementById('viewport-canvas-wrapper');
        const dropIndicator = document.getElementById('drop-zone-indicator');

        paletteItems.forEach(item => {
            item.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('element', item.dataset.element);
                e.dataTransfer.setData('design', item.dataset.design);
                e.dataTransfer.effectAllowed = 'copy';
                item.classList.add('dragging');
            });

            item.addEventListener('dragend', () => {
                item.classList.remove('dragging');
                if (dropIndicator) dropIndicator.classList.remove('active');
            });
        });

        // Accept drops on either the wrapper or the canvas itself
        const dropTarget = canvasWrapper || this.canvas;
        if (dropTarget) {
            dropTarget.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                if (dropIndicator) dropIndicator.classList.add('active');
            });

            dropTarget.addEventListener('dragleave', (e) => {
                // Only remove if we truly left the drop target
                if (!dropTarget.contains(e.relatedTarget)) {
                    if (dropIndicator) dropIndicator.classList.remove('active');
                }
            });

            dropTarget.addEventListener('drop', (e) => {
                e.preventDefault();
                if (dropIndicator) dropIndicator.classList.remove('active');

                const element = e.dataTransfer.getData('element');
                const design = e.dataTransfer.getData('design');
                if (!element || !design) return;

                // Normalize mouse coordinates using getBoundingClientRect for accuracy
                const rect = this.canvas.getBoundingClientRect();
                this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
                this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
                this.raycaster.setFromCamera(this.mouse, this.camera);

                // Raycast against the invisible drag plane at y=0.01
                const intersects = this.raycaster.intersectObject(this.dragPlaneMesh, false);
                let dropPoint = null;
                if (intersects.length > 0) {
                    dropPoint = intersects[0].point.clone();
                    dropPoint.y = 0; // Snap to ground level
                } else {
                    // Fallback: use the mathematical plane y=0
                    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
                    const target = new THREE.Vector3();
                    this.raycaster.ray.intersectPlane(plane, target);
                    if (target) dropPoint = target;
                }

                if (dropPoint) {
                    this.createPlacedObject(element, design, dropPoint);
                    AppState.getInstance().addPlacedElement({
                        id: Date.now().toString(),
                        element, design,
                        x: dropPoint.x, y: 0, z: dropPoint.z
                    });
                    window.uiManager?.showToast(`${design} ${element} placed! Click to select, double-click to remove.`);
                }
            });
        }
    }

    createPlacedObject(element, design, position) {
        const group = new THREE.Group();

        // Shared materials
        const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8a8f98, roughness: 0.82, metalness: 0.02 });
        const glassMat   = new THREE.MeshPhysicalMaterial({ color: 0x88ccff, roughness: 0.02, transparent: true, opacity: 0.38, transmission: 0.85, ior: 1.5 });
        const woodMat    = new THREE.MeshStandardMaterial({ color: 0x8a6b4b, roughness: 0.78, metalness: 0.05 });
        const metalMat   = new THREE.MeshStandardMaterial({ color: 0x5a5e68, roughness: 0.28, metalness: 0.80 });
        const frameMat   = new THREE.MeshStandardMaterial({ color: 0x252830, roughness: 0.30, metalness: 0.70 });
        const grassMat   = new THREE.MeshStandardMaterial({ color: 0x2d6a2d, roughness: 0.95, metalness: 0.0  });
        const waterMat   = new THREE.MeshStandardMaterial({ color: 0x2080a0, roughness: 0.05, metalness: 0.20, transparent: true, opacity: 0.80 });
        const stoneMat   = new THREE.MeshStandardMaterial({ color: 0x888878, roughness: 0.90, metalness: 0.0  });
        const handleMat  = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.20, metalness: 0.90 });

        const add = (mesh) => { mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); };
        const box = (w, h, d, mat, px=0, py=0, pz=0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat); m.position.set(px,py,pz); return m; };
        const cyl = (rt, rb, h, seg, mat, px=0, py=0, pz=0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg), mat); m.position.set(px,py,pz); return m; };
        const sph = (r, ws, hs, mat, px=0, py=0, pz=0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r,ws,hs), mat); m.position.set(px,py,pz); return m; };

        switch (element) {

            // ─── DOOR ───
            case 'door': {
                if (design === 'french') {
                    // Frame
                    add(box(1.45, 2.55, 0.08, frameMat, 0, 1.275, 0));
                    // Two panels
                    add(box(0.62, 2.30, 0.06, woodMat, -0.38, 1.15, 0.01));
                    add(box(0.62, 2.30, 0.06, woodMat,  0.38, 1.15, 0.01));
                    // Glass panes
                    add(box(0.50, 1.40, 0.04, glassMat, -0.38, 1.40, 0.02));
                    add(box(0.50, 1.40, 0.04, glassMat,  0.38, 1.40, 0.02));
                    // Handles
                    add(box(0.04, 0.14, 0.04, handleMat, -0.08, 1.15, 0.06));
                    add(box(0.04, 0.14, 0.04, handleMat,  0.08, 1.15, 0.06));
                } else if (design === 'sliding') {
                    // Track rail
                    add(box(1.60, 0.06, 0.06, metalMat, 0, 2.42, 0));
                    // Panel
                    add(box(1.30, 2.30, 0.06, glassMat, 0.12, 1.15, 0));
                    // Frame
                    add(box(1.60, 2.45, 0.10, frameMat, 0, 1.225, -0.02));
                    // Handle
                    add(box(0.04, 0.22, 0.05, handleMat, -0.52, 1.2, 0.05));
                } else {
                    // Modern single door — frame + panel + handle
                    add(box(1.30, 2.50, 0.10, frameMat, 0, 1.25, 0));
                    add(box(1.10, 2.30, 0.07, woodMat,  0, 1.25, 0.02));
                    // Small glass panel upper third
                    add(box(0.80, 0.70, 0.05, glassMat, 0, 1.90, 0.04));
                    // Crossbar divider
                    add(box(0.80, 0.04, 0.05, woodMat,  0, 1.55, 0.04));
                    // Handle
                    add(box(0.04, 0.18, 0.05, handleMat, 0.42, 1.2, 0.06));
                }
                break;
            }

            // ─── WINDOW ───
            case 'window': {
                if (design === 'bay') {
                    // Three-pane bay window
                    add(box(1.80, 1.30, 0.10, frameMat, 0, 0.95, 0));
                    add(box(0.52, 1.10, 0.06, glassMat, -0.58, 0.95,  0.02));
                    add(box(0.52, 1.10, 0.40, glassMat,  0,    0.95,  0.18));
                    add(box(0.52, 1.10, 0.06, glassMat,  0.58, 0.95,  0.02));
                    // Sill
                    add(box(1.85, 0.08, 0.16, stoneMat, 0, 0.38, 0.04));
                } else if (design === 'arched') {
                    // Frame rect
                    add(box(1.10, 1.50, 0.10, frameMat, 0, 0.95, 0));
                    // Glass
                    add(box(0.90, 1.10, 0.05, glassMat, 0, 0.88, 0.02));
                    // Arch topper (approximated as half-cylinder)
                    const archGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.10, 12, 1, false, 0, Math.PI);
                    const arch = new THREE.Mesh(archGeo, frameMat);
                    arch.rotation.z = Math.PI / 2;
                    arch.position.set(0, 1.52, 0);
                    arch.castShadow = true;
                    group.add(arch);
                    // Sill
                    add(box(1.15, 0.08, 0.14, stoneMat, 0, 0.38, 0.04));
                } else if (design === 'floor') {
                    // Floor-to-ceiling window
                    add(box(1.40, 2.60, 0.10, frameMat, 0, 1.30, 0));
                    add(box(1.20, 2.40, 0.05, glassMat, 0, 1.30, 0.02));
                    // Crossbar (horizontal)
                    add(box(1.20, 0.05, 0.06, frameMat, 0, 1.30, 0.02));
                    // Vertical divider
                    add(box(0.05, 2.40, 0.06, frameMat, 0, 1.30, 0.02));
                } else {
                    // Modern standard window — frame + glass + crossbars
                    add(box(1.10, 1.30, 0.10, frameMat, 0, 0.85, 0));
                    add(box(0.90, 1.10, 0.05, glassMat, 0, 0.85, 0.02));
                    // Crossbars
                    add(box(0.90, 0.04, 0.06, frameMat, 0, 0.85, 0.02));
                    add(box(0.04, 1.10, 0.06, frameMat, 0, 0.85, 0.02));
                    // Sill
                    add(box(1.15, 0.07, 0.12, stoneMat, 0, 0.28, 0.03));
                }
                break;
            }

            // ─── BALCONY ───
            case 'balcony': {
                const bFloor = box(2.20, 0.12, 1.30, concreteMat, 0, 0.06, 0.55);
                add(bFloor);
                // Side cheeks
                add(box(0.12, 1.05, 1.30, concreteMat, -1.04, 0.585, 0.55));
                add(box(0.12, 1.05, 1.30, concreteMat,  1.04, 0.585, 0.55));

                if (design === 'glass') {
                    // Glass panel railing
                    add(box(2.20, 0.90, 0.03, glassMat, 0, 0.57, 1.18));
                    add(box(2.20, 0.05, 0.06, metalMat, 0, 1.04, 1.18));
                } else if (design === 'metal') {
                    // Metal balusters + top rail
                    for (let px = -0.9; px <= 0.9; px += 0.3) {
                        add(cyl(0.025, 0.025, 0.88, 6, metalMat, px, 0.56, 1.18));
                    }
                    add(box(2.20, 0.05, 0.05, metalMat, 0, 1.02, 1.18));
                } else if (design === 'concrete') {
                    add(box(2.20, 0.90, 0.14, concreteMat, 0, 0.57, 1.18));
                    add(box(2.20, 0.08, 0.18, concreteMat, 0, 1.04, 1.18));
                } else {
                    // Planter balcony
                    add(box(2.20, 0.35, 0.25, concreteMat, 0, 0.295, 1.18));
                    for (const px of [-0.7, 0, 0.7]) {
                        add(sph(0.15, 6, 4, grassMat, px, 0.65, 1.18));
                    }
                }
                break;
            }

            // ─── PORCH ───
            case 'porch': {
                const pW = 3.0, pD = 2.2, pH = 2.6;
                // Platform
                add(box(pW, 0.22, pD, stoneMat, 0, 0.11, 0));
                // Four columns
                const colPositions = [[-pW/2+0.2, pH/2, -pD/2+0.2], [pW/2-0.2, pH/2, -pD/2+0.2],
                                       [-pW/2+0.2, pH/2,  pD/2-0.2], [pW/2-0.2, pH/2,  pD/2-0.2]];
                colPositions.forEach(([cx, cy, cz]) => {
                    add(cyl(0.10, 0.12, pH, 8, concreteMat, cx, cy, cz));
                });

                if (design === 'covered' || design === 'veranda') {
                    // Roof
                    add(box(pW + 0.4, 0.16, pD + 0.4, concreteMat, 0, pH + 0.22, 0));
                    // Fascia
                    add(box(pW + 0.4, 0.24, 0.10, frameMat, 0, pH + 0.06, (pD + 0.4)/2));
                    add(box(pW + 0.4, 0.24, 0.10, frameMat, 0, pH + 0.06, -(pD + 0.4)/2));
                } else if (design === 'pergola') {
                    // Open pergola beams
                    for (let bz = -pD/2+0.2; bz <= pD/2; bz += 0.55) {
                        add(box(pW + 0.3, 0.08, 0.08, woodMat, 0, pH + 0.14, bz));
                    }
                    add(box(0.12, 0.12, pD + 0.4, woodMat, -pW/2, pH + 0.14, 0));
                    add(box(0.12, 0.12, pD + 0.4, woodMat,  pW/2, pH + 0.14, 0));
                }
                break;
            }

            // ─── GARAGE ───
            case 'garage': {
                const gW = design === 'double' ? 5.8 : 3.4;
                const gD = 5.0, gH = 2.9;

                if (design === 'portico') {
                    // Open car shelter — roof + posts only
                    add(box(gW + 0.8, 0.18, gD + 0.8, concreteMat, 0, gH + 0.09, 0));
                    [[-gW/2, -gD/2], [gW/2, -gD/2], [-gW/2, gD/2], [gW/2, gD/2]].forEach(([px, pz]) => {
                        add(cyl(0.12, 0.14, gH, 8, concreteMat, px, gH/2, pz));
                    });
                } else {
                    // Enclosed garage — walls + garage door
                    // Back wall
                    add(box(gW, gH, 0.18, concreteMat, 0, gH/2, -gD/2));
                    // Side walls
                    add(box(0.18, gH, gD, concreteMat, -gW/2, gH/2, 0));
                    add(box(0.18, gH, gD, concreteMat,  gW/2, gH/2, 0));
                    // Roof
                    add(box(gW + 0.3, 0.20, gD + 0.3, concreteMat, 0, gH + 0.10, 0));
                    // Garage door (front face)
                    const gDoor = box(gW - 0.25, gH - 0.25, 0.07,
                        new THREE.MeshStandardMaterial({ color: 0x4a4a5a, roughness: 0.28, metalness: 0.65 }),
                        0, (gH - 0.25)/2, gD/2);
                    gDoor.name = 'garageDoor';
                    gDoor.userData = { type: 'garageDoor', isOpen: false, closedY: (gH - 0.25)/2 };
                    gDoor.castShadow = true;
                    group.add(gDoor);
                    // Door panels (horizontal lines)
                    for (let i = 1; i < 4; i++) {
                        add(box(gW - 0.30, 0.04, 0.08, metalMat, 0, i * (gH - 0.25)/4, gD/2 + 0.04));
                    }
                }
                break;
            }

            // ─── GARDEN ───
            case 'garden': {
                if (design === 'pool') {
                    // Pool + deck + loungers
                    add(box(3.0, 0.35, 2.0, waterMat, 0, 0.175, 0));
                    // Pool rim
                    add(box(3.30, 0.10, 2.30, stoneMat, 0, 0.35, 0));
                    // Pool deck
                    add(box(4.5, 0.06, 3.5, stoneMat, 0, 0.03, 0));
                    // Loungers
                    add(box(0.55, 0.28, 1.60, woodMat, -1.9, 0.14, 0));
                    add(box(0.55, 0.28, 1.60, woodMat,  1.9, 0.14, 0));
                } else {
                    // Lawn + trees + shrubs
                    add(box(3.5, 0.06, 2.5, grassMat, 0, 0.03, 0));
                    // Path stones
                    add(box(0.40, 0.05, 0.40, stoneMat,  0,    0.05, 0.8));
                    add(box(0.40, 0.05, 0.40, stoneMat,  0,    0.05, 0.2));
                    add(box(0.40, 0.05, 0.40, stoneMat,  0,    0.05,-0.4));
                    // Trees (trunk + canopy)
                    const treeData = [[-1.2, 1.0], [1.2, 0.8], [-0.4, -0.9], [1.0, -0.8]];
                    treeData.forEach(([tx, tz]) => {
                        const tH = 1.5 + Math.random() * 0.8;
                        add(cyl(0.06, 0.09, tH * 0.35, 6,
                            new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.85 }),
                            tx, tH * 0.175, tz));
                        add(sph(0.30 + Math.random() * 0.18, 7, 5, grassMat, tx, tH * 0.35 + 0.28, tz));
                    });
                    // Shrubs
                    [[-1.4, -0.7], [1.4, 0.5], [0.6, -1.0]].forEach(([sx, sz]) => {
                        add(sph(0.18 + Math.random() * 0.10, 6, 4, grassMat, sx, 0.18, sz));
                    });
                }
                break;
            }
        }

        // Place at y=0 exactly on the ground
        group.position.set(position.x, 0, position.z);
        group.userData = { isPlaced: true, element, design, draggable: true };

        // Selection highlight box
        const bHelper = new THREE.BoxHelper(group, 0x00f2ff);
        bHelper.visible = false;
        group.add(bHelper);
        group.userData.highlight = bHelper;

        // Scale-in animation: start at 0, ease to 1
        group.scale.set(0, 0, 0);
        const scaleStart = performance.now();
        const scaleDuration = 350;
        const scaleAnim = (now) => {
            const t = Math.min((now - scaleStart) / scaleDuration, 1);
            const eased = 1 - Math.pow(1 - t, 3); // cubic ease-out
            group.scale.setScalar(eased);
            if (t < 1) requestAnimationFrame(scaleAnim);
        };
        requestAnimationFrame(scaleAnim);

        this.scene.add(group);
        this.placedObjects.push(group);
        this.interactables.push(group);

        return group;
    }

    onCanvasClick(event) {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.mouse, this.camera);

        // Check for placed objects first
        const placedIntersects = this.raycaster.intersectObjects(this.placedObjects, true);
        if (placedIntersects.length > 0) {
            // Find the top-level placed object group
            let obj = placedIntersects[0].object;
            while (obj.parent && !obj.userData.isPlaced) {
                obj = obj.parent;
            }
            if (obj.userData.isPlaced) {
                if (event.detail === 2) {
                    // Double-click to remove
                    this.removePlacedObject(obj);
                } else {
                    // Single click to select/highlight
                    this.placedObjects.forEach(o => {
                        if (o.userData.highlight) o.userData.highlight.visible = false;
                    });
                    if (obj.userData.highlight) obj.userData.highlight.visible = true;
                }
                return;
            }
        }

        // Check for built-in interactables
        const intersects = this.raycaster.intersectObjects(this.interactables, false);
        if (intersects.length > 0) {
            const obj = intersects[0].object;
            this.triggerInteraction(obj);
        }
    }

    removePlacedObject(obj) {
        const idx = this.placedObjects.indexOf(obj);
        if (idx > -1) {
            this.placedObjects.splice(idx, 1);
            // Remove from app state
            const state = AppState.getInstance();
            state.config.placedElements = state.config.placedElements.filter(
                e => !(Math.abs(e.x - obj.position.x) < 0.1 && Math.abs(e.z - obj.position.z) < 0.1)
            );
            state.saveToStorage();
        }
        this.scene.remove(obj);
        window.uiManager?.showToast('Element removed');
    }

    onCanvasMouseMove(event) {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    }

    triggerInteraction(obj) {
        const { type } = obj.userData;
        if (type === 'door') {
            obj.userData.isOpen = !obj.userData.isOpen;
            const targetRotY = obj.userData.isOpen ? -Math.PI/2 : 0;
            this.animateRotation(obj, targetRotY);
            this.showHint(obj.userData.isOpen ? 'Door opened' : 'Door closed');
        } else if (type === 'window') {
            obj.userData.isOpen = !obj.userData.isOpen;
            const targetRotY = obj.userData.isOpen ? Math.PI/8 : 0;
            this.animateRotation(obj, targetRotY);
            this.showHint(obj.userData.isOpen ? 'Window opened' : 'Window closed');
        } else if (type === 'garageDoor') {
            obj.userData.isOpen = !obj.userData.isOpen;
            const targetY = obj.userData.isOpen ? obj.userData.closedY + 2.5 : obj.userData.closedY;
            this.animateTranslationY(obj, targetY);
            this.showHint(obj.userData.isOpen ? 'Garage door opened' : 'Garage door closed');
        } else if (type === 'gate') {
            obj.userData.isOpen = !obj.userData.isOpen;
            if (obj.userData.side !== undefined) {
                // Swing gate
                const targetRotY = obj.userData.isOpen ? (obj.userData.side * Math.PI/3) : 0;
                this.animateRotation(obj, targetRotY);
            } else {
                // Sliding gate
                const targetX = obj.userData.isOpen ? obj.userData.closedX + 3 : obj.userData.closedX;
                this.animateTranslationX(obj, targetX);
            }
            this.showHint(obj.userData.isOpen ? 'Gate opened' : 'Gate closed');
        }
    }

    animateRotation(obj, targetY) {
        const startY = obj.rotation.y;
        const duration = 600;
        const start = performance.now();
        const tick = (now) => {
            const t = Math.min((now - start) / duration, 1);
            const eased = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
            obj.rotation.y = startY + (targetY - startY) * eased;
            if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }

    animateTranslationY(obj, targetY) {
        const startY = obj.position.y;
        const duration = 800;
        const start = performance.now();
        const tick = (now) => {
            const t = Math.min((now - start) / duration, 1);
            const eased = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
            obj.position.y = startY + (targetY - startY) * eased;
            if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }

    animateTranslationX(obj, targetX) {
        const startX = obj.position.x;
        const duration = 800;
        const start = performance.now();
        const tick = (now) => {
            const t = Math.min((now - start) / duration, 1);
            const eased = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
            obj.position.x = startX + (targetX - startX) * eased;
            if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }

    showHint(message) {
        const el = document.getElementById('viewport-overlay');
        if (!el) return;
        const span = el.querySelector('.overlay-hint span');
        if (span) span.textContent = message;
        el.style.opacity = '1';
        setTimeout(() => { el.style.opacity = '0'; }, 1800);
    }

    updateMetrics() {
        const triEl = document.getElementById('tri-count');
        if (triEl) triEl.textContent = this.triangleCount.toLocaleString();
    }

    onResize() {
        const width = this.canvas.clientWidth;
        const height = Math.max(this.canvas.clientHeight, 1);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
    }

    animate() {
        if (!this.isVisible) return;
        this.animationId = requestAnimationFrame(() => this.animate());
        const now = performance.now();
        this.frameCount++;
        if (now - this.lastTime >= 500) {
            this.fps = Math.round((this.frameCount * 1000) / (now - this.lastTime));
            this.frameCount = 0; this.lastTime = now;
            const fpsEl = document.getElementById('fps-counter');
            if (fpsEl) fpsEl.textContent = this.fps;
        }
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }

    resetCamera() {
        this.camera.position.set(25, 20, 25);
        this.controls.target.set(0, 3, 0);
        this.controls.update();
    }

    captureScreenshot() {
        this.renderer.render(this.scene, this.camera);
        return this.canvas.toDataURL('image/png');
    }

    downloadScreenshot() {
        const dataUrl = this.captureScreenshot();
        const link = document.createElement('a');
        const config = AppState.getInstance().getConfig();
        link.download = `morphitecture_design_${String(config.designSeed).padStart(3,'0')}.png`;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return dataUrl;
    }

    dispose() {
        if (this.animationId) cancelAnimationFrame(this.animationId);
        this.renderer?.dispose();
    }
}


// ═══════════════════════════════════════════════════════════════
// HERO ENGINE
// ═══════════════════════════════════════════════════════════════
class HeroEngine {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) return;
        if (window.innerWidth < 768) { this.canvas.style.display = 'none'; return; }

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.z = 30;
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: false });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        this.wireframes = []; this.mouseX = 0; this.mouseY = 0; this.targetX = 0; this.targetY = 0;
        this.initWireframes(); this.setupEvents(); this.animate();
    }

    initWireframes() {
        const geometries = [new THREE.BoxGeometry(4,6,4), new THREE.BoxGeometry(3,8,3), new THREE.BoxGeometry(5,4,5), new THREE.ConeGeometry(3,6,4), new THREE.CylinderGeometry(2,2,5,6)];
        const material = new THREE.MeshBasicMaterial({ color: 0x00f2ff, wireframe: true, transparent: true, opacity: 0.12 });
        for (let i = 0; i < 15; i++) {
            const mesh = new THREE.Mesh(geometries[Math.floor(Math.random() * geometries.length)], material.clone());
            mesh.position.set((Math.random()-0.5)*40, (Math.random()-0.5)*30, (Math.random()-0.5)*20-10);
            mesh.rotation.set(Math.random()*Math.PI, Math.random()*Math.PI, 0);
            mesh.userData = { rotX: (Math.random()-0.5)*0.002, rotY: (Math.random()-0.5)*0.002, floatSpeed: Math.random()*0.001+0.0005, floatOffset: Math.random()*Math.PI*2 };
            this.scene.add(mesh); this.wireframes.push(mesh);
        }
        const geo = new THREE.BufferGeometry();
        const positions = new Float32Array(300);
        for (let i = 0; i < 300; i++) positions[i] = (Math.random()-0.5)*60;
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.particles = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x00f2ff, size: 0.1, transparent: true, opacity: 0.6 }));
        this.scene.add(this.particles);
    }

    setupEvents() {
        document.addEventListener('mousemove', (e) => {
            this.mouseX = (e.clientX/window.innerWidth)*2-1;
            this.mouseY = -(e.clientY/window.innerHeight)*2+1;
        });
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth/window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        const time = Date.now() * 0.001;
        this.targetX += (this.mouseX - this.targetX) * 0.05;
        this.targetY += (this.mouseY - this.targetY) * 0.05;
        this.camera.position.x += (this.targetX * 5 - this.camera.position.x) * 0.02;
        this.camera.position.y += (this.targetY * 5 - this.camera.position.y) * 0.02;
        this.camera.lookAt(0, 0, 0);
        this.wireframes.forEach(m => {
            m.rotation.x += m.userData.rotX; m.rotation.y += m.userData.rotY;
            m.position.y += Math.sin(time * m.userData.floatSpeed + m.userData.floatOffset) * 0.01;
        });
        if (this.particles) this.particles.rotation.y = time * 0.05;
        this.renderer.render(this.scene, this.camera);
    }
}


// ═══════════════════════════════════════════════════════════════
// UI MANAGER
// ═══════════════════════════════════════════════════════════════
class UIManager {
    constructor() {
        this.appState = AppState.getInstance();
        this.studioEngine = null;
        this.heroEngine = null;
        this.init();
    }

    init() {
        this.initNavigation();
        this.initMobileMenu();
        this.initStudioControls();
        this.initGalleryFilters();
        this.initPricingModule();
        this.initBlogAnimations();
        this.initDashboard();
        this.initConsultationForm();
        this.initCalendar();
        this.initMobileBottomSheet();
        this.initCounters();
        this.initReadingProgress();
    }

    initNavigation() {
        const nav = document.getElementById('main-nav');
        if (!nav) return;
        let lastScroll = 0, ticking = false;
        window.addEventListener('scroll', () => {
            if (!ticking) {
                requestAnimationFrame(() => {
                    const cur = window.scrollY;
                    if (cur > lastScroll && cur > 100) { nav.classList.add('nav-hidden'); nav.classList.remove('nav-visible'); }
                    else { nav.classList.remove('nav-hidden'); nav.classList.add('nav-visible'); }
                    lastScroll = cur; ticking = false;
                });
                ticking = true;
            }
        });
        document.querySelectorAll('a[href^="#"]').forEach(a => {
            a.addEventListener('click', e => {
                e.preventDefault();
                const t = document.querySelector(a.getAttribute('href'));
                if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });
    }

    initMobileMenu() {
        const btn = document.querySelector('.mobile-menu-btn');
        const navLinks = document.querySelector('.nav-links');
        if (!btn || !navLinks) return;

        let isOpen = false;
        const open = () => {
            isOpen = true;
            navLinks.classList.add('mobile-open');
            btn.classList.add('menu-active');
            btn.setAttribute('aria-label', 'Close menu');
            document.body.style.overflow = 'hidden';
        };
        const close = () => {
            isOpen = false;
            navLinks.classList.remove('mobile-open');
            btn.classList.remove('menu-active');
            btn.setAttribute('aria-label', 'Open menu');
            document.body.style.overflow = '';
        };

        btn.addEventListener('click', () => isOpen ? close() : open());
        navLinks.querySelectorAll('a').forEach(a => {
            a.addEventListener('click', () => { if (isOpen) close(); });
        });
        document.addEventListener('click', (e) => {
            if (isOpen && !btn.contains(e.target) && !navLinks.contains(e.target)) close();
        });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen) close(); });
    }

    initStudioControls() {
        this.heroEngine = new HeroEngine('hero-canvas');
        this.studioEngine = new StudioEngine('studio-canvas');

        // House Style selector
        document.querySelectorAll('.style-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.style-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.appState.updateConfig('houseStyle', btn.dataset.style);
                this.updatePriceDisplay();
            });
        });

        // Plot Size
        document.querySelectorAll('input[name="plotSize"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                this.appState.updateConfig('plotSize', parseInt(e.target.value));
                this.updatePriceDisplay(); this.updatePlotVisualizer();
            });
        });

        // Plot Shape
        document.querySelectorAll('.shape-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.shape-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.appState.updateConfig('plotShape', btn.dataset.shape);
                this.appState.updateConfig('shape', btn.dataset.shape);
            });
        });

        // Floor Slider
        const floorSlider = document.getElementById('floor-slider');
        if (floorSlider) {
            floorSlider.addEventListener('input', (e) => {
                const val = parseInt(e.target.value);
                const fv = document.getElementById('floor-value');
                if (fv) fv.textContent = val;
                this.appState.updateConfig('floors', val);
                this.updatePriceDisplay();
            });
        }

        // Material
        document.querySelectorAll('.material-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.material-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.appState.updateConfig('material', btn.dataset.material);
            });
        });

        // Boundary Wall
        const boundaryToggle = document.getElementById('toggle-boundary');
        if (boundaryToggle) {
            boundaryToggle.addEventListener('change', (e) => {
                this.appState.updateConfig('boundaryWall', e.target.checked);
                const selector = document.getElementById('wall-style-selector');
                if (selector) selector.style.display = e.target.checked ? 'flex' : 'none';
            });
        }

        document.querySelectorAll('.wall-style-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.wall-style-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.appState.updateConfig('boundaryWallStyle', btn.dataset.wall);
            });
        });

        // Gate
        const gateToggle = document.getElementById('toggle-gate');
        if (gateToggle) {
            gateToggle.addEventListener('change', (e) => {
                this.appState.updateConfig('gate', e.target.checked);
                const selector = document.getElementById('gate-style-selector');
                if (selector) selector.style.display = e.target.checked ? 'flex' : 'none';
            });
        }

        document.querySelectorAll('.gate-style-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.gate-style-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.appState.updateConfig('gateStyle', btn.dataset.gate);
            });
        });

        // Customize
        const customizeBtn = document.getElementById('customize-btn');
        if (customizeBtn) {
            customizeBtn.addEventListener('click', () => {
                const newSeed = Math.floor(Math.random() * 999) + 1;
                this.appState.updateConfig('designSeed', newSeed);
                customizeBtn.classList.add('btn-pulse');
                setTimeout(() => customizeBtn.classList.remove('btn-pulse'), 500);
                this.showToast(`New design generated! ID: #${String(newSeed).padStart(3, '0')}`);
            });
        }

        document.getElementById('reset-camera')?.addEventListener('click', () => this.studioEngine?.resetCamera());

        document.getElementById('capture-render')?.addEventListener('click', () => {
            if (this.studioEngine) {
                const dataUrl = this.studioEngine.downloadScreenshot();
                this.appState.addRender({ image: dataUrl, config: this.appState.getConfig() });
                this.showToast('Screenshot saved to your downloads!');
            }
        });

        document.getElementById('fullscreen-viewport')?.addEventListener('click', () => {
            const container = document.getElementById('viewport-container');
            if (container?.requestFullscreen) container.requestFullscreen();
        });

        document.getElementById('day-night-toggle')?.addEventListener('click', (btn) => {
            const isNight = btn.currentTarget.classList.toggle('night-mode');
            this.studioEngine?.setNightMode(isNight);
            btn.currentTarget.title = isNight ? 'Switch to Day Mode' : 'Switch to Night Mode';
            this.showToast(isNight ? 'Night mode activated' : 'Day mode activated');
        });

        document.getElementById('save-config-btn')?.addEventListener('click', () => {
            const config = this.appState.getConfig();
            const price = PriceCalculator.calculate(config.plotSize, config.floors, config.package, config.houseStyle);
            this.appState.saveDesign({ ...config, price: price.total });
            this.showSuccessModal();
        });

        this.updatePriceDisplay();
        this.updatePlotVisualizer();
    }

    updatePriceDisplay() {
        const config = this.appState.getConfig();
        const price = PriceCalculator.calculate(config.plotSize, config.floors, config.package, config.houseStyle);
        const el = (id) => document.getElementById(id);

        if (el('price-plot-size')) el('price-plot-size').textContent = `${config.plotSize} yd²`;
        if (el('floor-multiplier')) el('floor-multiplier').textContent = `× ${price.floorMultiplier}`;
        if (el('total-price')) el('total-price').textContent = `PKR ${price.formatted}`;

        const sub = `For ${config.plotSize} yd² • ${config.houseStyle} • ${config.floors} Floor${config.floors>1?'s':''} • ${config.material.charAt(0).toUpperCase()+config.material.slice(1)}`;
        if (el('standard-price')) el('standard-price').textContent = PriceCalculator.calculate(config.plotSize, config.floors, 'standard', config.houseStyle).formatted;
        if (el('premium-price')) el('premium-price').textContent = PriceCalculator.calculate(config.plotSize, config.floors, 'premium', config.houseStyle).formatted;
        if (el('standard-subtitle')) el('standard-subtitle').textContent = sub;
        if (el('premium-subtitle')) el('premium-subtitle').textContent = sub;
        if (el('package-price')) el('package-price').textContent = price.formatted;
        if (el('package-subtitle')) el('package-subtitle').textContent = sub;
    }

    updatePlotVisualizer() {
        const config = this.appState.getConfig();
        const plotRect = document.getElementById('plot-rect');
        const plotLabel = document.getElementById('plot-label');
        const yardstickBar = document.querySelector('.yardstick-bar');
        if (plotRect && plotLabel) {
            const scale = Math.sqrt(config.plotSize / 1500);
            plotRect.style.width = `${scale * 80}%`;
            plotRect.style.height = `${scale * 80}%`;
            plotLabel.textContent = `${config.plotSize} yd²`;
        }
        if (yardstickBar) yardstickBar.style.width = `${(config.plotSize / 1500) * 100}%`;
    }

    initGalleryFilters() {
        const filterBtns = document.querySelectorAll('.filter-btn');
        const cards = document.querySelectorAll('.gallery-card');
        if (!filterBtns.length) return;
        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                filterBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const filter = btn.dataset.filter;
                cards.forEach(card => {
                    const show = filter === 'all' || card.dataset.category === filter;
                    card.style.display = show ? 'block' : 'none';
                    if (show) setTimeout(() => card.style.opacity = '1', 10);
                    else { card.style.opacity = '0'; setTimeout(() => card.style.display = 'none', 300); }
                });
            });
        });
    }

    initPricingModule() {
        document.querySelectorAll('.plot-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.plot-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const size = parseInt(btn.dataset.size);
                this.appState.updateConfig('plotSize', size);
                document.querySelector(`input[name="plotSize"][value="${size}"]`)?.click();
                this.updatePriceDisplay(); this.updatePlotVisualizer();
            });
        });

        document.querySelectorAll('.pkg-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.pkg-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const pkg = btn.dataset.package;
                this.appState.updateConfig('package', pkg);
                const stdCard = document.getElementById('pricing-card-standard');
                const premCard = document.getElementById('pricing-card-premium');
                if (stdCard) stdCard.style.display = pkg === 'standard' ? 'block' : 'none';
                if (premCard) premCard.style.display = pkg === 'premium' ? 'block' : 'none';
                this.updatePriceDisplay();
            });
        });

        ['save-pricing-btn', 'save-pricing-btn-premium'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', () => {
                const config = this.appState.getConfig();
                const price = PriceCalculator.calculate(config.plotSize, config.floors, config.package, config.houseStyle);
                this.appState.saveDesign({ ...config, price: price.total });
                this.showSuccessModal();
            });
        });
    }

    initBlogAnimations() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry, i) => {
                if (entry.isIntersecting) { setTimeout(() => entry.target.classList.add('revealed'), i * 100); observer.unobserve(entry.target); }
            });
        }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
        document.querySelectorAll('.blog-card').forEach(card => observer.observe(card));

        document.querySelectorAll('.blog-cat').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.blog-cat').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const cat = btn.dataset.cat;
                document.querySelectorAll('.blog-card').forEach(card => {
                    card.style.display = (cat === 'all' || card.dataset.category === cat) ? '' : 'none';
                });
            });
        });
    }

    initDashboard() {
        document.getElementById('share-design-btn')?.addEventListener('click', () => {
            const shareData = btoa(JSON.stringify(this.appState.getConfig()));
            navigator.clipboard?.writeText(`${window.location.origin}?design=${shareData}`);
            this.showToast('Design link copied to clipboard!');
        });
        this.renderSavedDesigns();
    }

    renderSavedDesigns() {
        const twinList = document.getElementById('twin-list');
        if (!twinList) return;
        const designs = this.appState.user.savedDesigns;
        if (!designs.length) {
            twinList.innerHTML = '<p style="color:var(--arch-grey);text-align:center;padding:var(--space-xl)">No saved designs yet. Start designing!</p>';
            return;
        }
        twinList.innerHTML = designs.map(d => `
            <div class="twin-item" data-id="${d.id}">
                <div class="twin-preview"><div class="twin-3d-placeholder">3D</div></div>
                <div class="twin-info">
                    <h4>Design #${d.id.slice(-4)}</h4>
                    <p>${d.plotSize} yd² • ${d.houseStyle || 'modern'} • ${d.material.charAt(0).toUpperCase()+d.material.slice(1)} • ${d.floors} Floor${d.floors>1?'s':''}</p>
                    <span class="twin-date">${d.date}</span>
                </div>
                <div class="twin-actions">
                    <button class="twin-btn load-btn" data-id="${d.id}">Load</button>
                    <button class="twin-btn delete-btn" data-id="${d.id}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
                </div>
            </div>`).join('');

        twinList.querySelectorAll('.load-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const design = this.appState.user.savedDesigns.find(d => d.id === btn.dataset.id);
                if (design) {
                    Object.keys(design).forEach(key => { if (!['id','date','price'].includes(key)) this.appState.updateConfig(key, design[key]); });
                    this.showToast('Design loaded!');
                }
            });
        });
        twinList.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', () => { this.appState.deleteDesign(btn.dataset.id); this.renderSavedDesigns(); this.showToast('Design deleted'); });
        });
        const twinCount = document.getElementById('twin-count');
        if (twinCount) twinCount.textContent = designs.length;
    }

    initConsultationForm() {
        const form = document.getElementById('consultation-form');
        if (!form) return;

        const message = document.getElementById('message');
        const charCount = document.getElementById('char-count');
        message?.addEventListener('input', () => { if (charCount) charCount.textContent = message.value.length; });

        const inputs = form.querySelectorAll('input, textarea, select');
        inputs.forEach(input => {
            input.addEventListener('blur', () => this.validateField(input));
            input.addEventListener('input', () => { if (input.closest('.form-group')?.classList.contains('invalid')) this.validateField(input); });
        });

        const submitBtn = document.getElementById('submit-btn');

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            let isValid = true;
            inputs.forEach(input => { if (!this.validateField(input)) isValid = false; });
            if (!isValid) return;

            submitBtn?.classList.add('btn-loading');
            if (submitBtn) submitBtn.disabled = true;
            await new Promise(r => setTimeout(r, 2000));
            submitBtn?.classList.remove('btn-loading');
            if (submitBtn) submitBtn.disabled = false;
            this.showToast('Consultation request submitted!');
            form.reset();
            if (charCount) charCount.textContent = '0';
        });

        const prefPlot = document.getElementById('pref-plot');
        if (prefPlot) { prefPlot.value = this.appState.getConfig().plotSize; }
    }

    validateField(field) {
        const group = field.closest('.form-group');
        if (!group) return true;
        const isValid = field.checkValidity();
        group.classList.remove('valid', 'invalid');
        group.classList.add(isValid ? 'valid' : 'invalid');
        return isValid;
    }

    initCalendar() {
        const calendarGrid = document.getElementById('calendar-grid');
        if (!calendarGrid) return;

        let currentDate = new Date();
        let selectedDate = null;

        const renderCalendar = () => {
            const year = currentDate.getFullYear(), month = currentDate.getMonth();
            const monthYearEl = document.getElementById('cal-month-year');
            if (monthYearEl) monthYearEl.textContent = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

            const firstDay = new Date(year, month, 1).getDay();
            const daysInMonth = new Date(year, month + 1, 0).getDate();
            const today = new Date();
            let html = ['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => `<div class="cal-day-header">${d}</div>`).join('');
            for (let i = 0; i < firstDay; i++) html += '<div></div>';
            for (let day = 1; day <= daysInMonth; day++) {
                const date = new Date(year, month, day);
                const isToday = date.toDateString() === today.toDateString();
                const isPast = date < new Date(today.getFullYear(), today.getMonth(), today.getDate());
                const isSelected = selectedDate && date.toDateString() === selectedDate.toDateString();
                let cls = 'cal-day';
                if (isPast) cls += ' disabled';
                if (isToday) cls += ' today';
                if (isSelected) cls += ' selected';
                html += `<button class="${cls}" ${isPast ? 'disabled' : ''} data-day="${day}">${day}</button>`;
            }
            calendarGrid.innerHTML = html;

            calendarGrid.querySelectorAll('.cal-day:not(.disabled)').forEach(btn => {
                btn.addEventListener('click', () => {
                    selectedDate = new Date(year, month, parseInt(btn.dataset.day));
                    renderCalendar();
                });
            });
        };

        document.getElementById('prev-month')?.addEventListener('click', () => { currentDate.setMonth(currentDate.getMonth()-1); renderCalendar(); });
        document.getElementById('next-month')?.addEventListener('click', () => { currentDate.setMonth(currentDate.getMonth()+1); renderCalendar(); });

        document.querySelectorAll('.time-slot').forEach(slot => {
            slot.addEventListener('click', () => {
                document.querySelectorAll('.time-slot').forEach(s => s.classList.remove('selected'));
                slot.classList.add('selected');
            });
        });

        renderCalendar();
    }

    initMobileBottomSheet() {
        const toggle = document.getElementById('mobile-panel-toggle');
        const sheet = document.getElementById('bottom-sheet');
        const overlay = document.getElementById('bottom-sheet-overlay');
        const content = document.getElementById('bottom-sheet-content');
        if (!toggle || !sheet) return;
        const controlPanel = document.getElementById('control-panel');
        if (controlPanel && content) content.innerHTML = controlPanel.innerHTML;
        const openSheet = () => { sheet.classList.add('active'); overlay?.classList.add('active'); document.body.style.overflow = 'hidden'; };
        const closeSheet = () => { sheet.classList.remove('active'); overlay?.classList.remove('active'); document.body.style.overflow = ''; };
        toggle.addEventListener('click', openSheet);
        overlay?.addEventListener('click', closeSheet);
        let startY = 0;
        sheet?.addEventListener('touchstart', (e) => { startY = e.touches[0].clientY; });
        sheet?.addEventListener('touchmove', (e) => { if (e.touches[0].clientY - startY > 100) closeSheet(); });
    }

    initCounters() {
        const counters = document.querySelectorAll('.stat-number');
        if (!counters.length) return;
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const target = parseInt(entry.target.dataset.count);
                    this.animateCounter(entry.target, target);
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });
        counters.forEach(c => observer.observe(c));
    }

    animateCounter(el, target) {
        const duration = 2000, start = performance.now();
        const update = (now) => {
            const p = Math.min((now - start) / duration, 1);
            const e = 1 - Math.pow(1 - p, 3);
            el.textContent = Math.round(e * target).toLocaleString();
            if (p < 1) requestAnimationFrame(update);
        };
        requestAnimationFrame(update);
    }

    initReadingProgress() {
        const bar = document.getElementById('reading-progress');
        if (!bar) return;
        window.addEventListener('scroll', () => {
            const p = (window.scrollY / (document.documentElement.scrollHeight - window.innerHeight)) * 100;
            bar.style.width = `${p}%`;
        });
    }

    showSuccessModal() {
        const modal = document.getElementById('success-modal');
        if (!modal) return;
        modal.classList.add('active');
        document.getElementById('modal-close')?.addEventListener('click', () => modal.classList.remove('active'), { once: true });
        setTimeout(() => modal.classList.remove('active'), 3500);
    }

    showToast(message) {
        document.querySelectorAll('.toast-notification').forEach(t => t.remove());
        const toast = document.createElement('div');
        toast.className = 'toast-notification';
        toast.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%) translateY(80px);background:var(--glass-bg);backdrop-filter:blur(12px);border:1px solid var(--glass-border);color:var(--white);padding:12px 24px;border-radius:8px;font-size:.9rem;z-index:3000;transition:transform .4s cubic-bezier(.25,.46,.45,.94);box-shadow:var(--shadow-card);white-space:nowrap;';
        toast.textContent = message;
        document.body.appendChild(toast);
        requestAnimationFrame(() => { toast.style.transform = 'translateX(-50%) translateY(0)'; });
        setTimeout(() => { toast.style.transform = 'translateX(-50%) translateY(80px)'; setTimeout(() => toast.remove(), 400); }, 3000);
    }
}

// ═══════════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
    const uiManager = new UIManager();
    window.morphitecture = { appState: AppState.getInstance(), uiManager, PriceCalculator };
    window.uiManager = uiManager;
    console.log('🏗️ Morphitecture v3.0 initialized');
});