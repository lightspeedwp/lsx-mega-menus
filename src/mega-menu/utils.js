/**
 * Local helpers that replace imports of `@wordpress/block-library` internals.
 *
 * The block-library package does not expose these modules publicly and its
 * internal file layout changes between releases, which broke the build.
 * `updateAttributes` and `ItemSubmenuIcon` are copies of the implementations
 * shipped with `@wordpress/block-library` 12.2.0 (GPL-2.0-or-later), kept here
 * so the build no longer depends on package internals.
 */

/**
 * WordPress dependencies
 */
import { createElement } from '@wordpress/element';
import { SVG, Path } from '@wordpress/primitives';
import { escapeHTML } from '@wordpress/escape-html';
import { getPath, safeDecodeURI } from '@wordpress/url';

/**
 * Minimal replacement for the `classnames` package: joins string and number
 * arguments, the keys of object arguments whose values are truthy, and
 * nested arrays.
 *
 * @param {...(string|number|Object|Array|undefined)} args Class names or a map of class names to conditions.
 * @return {string} The joined class names.
 */
export function classnames( ...args ) {
	const classes = [];

	args.forEach( ( arg ) => {
		if ( ! arg ) {
			return;
		}

		if ( typeof arg === 'string' || typeof arg === 'number' ) {
			classes.push( arg );
		} else if ( Array.isArray( arg ) ) {
			classes.push( classnames( ...arg ) );
		} else if ( typeof arg === 'object' ) {
			Object.keys( arg ).forEach( ( key ) => {
				if ( arg[ key ] ) {
					classes.push( key );
				}
			} );
		}
	} );

	return classes.filter( Boolean ).join( ' ' );
}

/**
 * The submenu indicator icon used by the navigation block.
 *
 * @return {Object} The icon element.
 */
export const ItemSubmenuIcon = () =>
	createElement(
		SVG,
		{
			xmlns: 'http://www.w3.org/2000/svg',
			width: '12',
			height: '12',
			viewBox: '0 0 12 12',
			fill: 'none',
		},
		createElement( Path, {
			d: 'M1.50002 4L6.00002 8L10.5 4',
			strokeWidth: '1.5',
		} )
	);

/**
 * Determines if an entity link should be severed based on URL changes.
 *
 * @param {string} originalUrl - The original URL.
 * @param {string} newUrl      - The new URL.
 * @return {boolean} True if the entity link should be severed.
 */
const shouldSeverEntityLink = ( originalUrl, newUrl ) => {
	if ( ! originalUrl || ! newUrl ) {
		return false;
	}

	const normalizePath = ( path ) => {
		if ( ! path ) {
			return '';
		}
		return path.replace( /\/+$/, '' );
	};

	const createUrlObject = ( url, baseUrl = null ) => {
		try {
			const base =
				baseUrl ||
				( typeof window !== 'undefined'
					? window.location.origin
					: 'https://wordpress.org' );
			return new URL( url, base );
		} catch {
			return null;
		}
	};

	const originalUrlObj = createUrlObject( originalUrl );

	if ( ! originalUrlObj ) {
		return true;
	}

	const newUrlObj = createUrlObject( newUrl, originalUrl );

	if ( ! newUrlObj ) {
		return true;
	}

	const originalHostname = originalUrlObj.hostname;
	const newHostname = newUrlObj.hostname;
	const originalPath = normalizePath( getPath( originalUrlObj.toString() ) );
	const newPath = normalizePath( getPath( newUrlObj.toString() ) );

	if ( originalHostname !== newHostname || originalPath !== newPath ) {
		return true;
	}

	const originalP = originalUrlObj.searchParams.get( 'p' );
	const newP = newUrlObj.searchParams.get( 'p' );

	if ( originalP && newP && originalP !== newP ) {
		return true;
	}

	const originalPageId = originalUrlObj.searchParams.get( 'page_id' );
	const newPageId = newUrlObj.searchParams.get( 'page_id' );

	if ( originalPageId && newPageId && originalPageId !== newPageId ) {
		return true;
	}

	if ( ( originalP && newPageId ) || ( originalPageId && newP ) ) {
		return true;
	}

	return false;
};

/**
 * Link Control onChange handler that updates block attributes when a setting is changed.
 *
 * @param {Object}                       updatedValue    New block attributes to update.
 * @param {(attributes: Object) => void} setAttributes   Block attribute update function.
 * @param {Object}                       blockAttributes Current block attributes.
 * @return {Object} Whether the link points to an entity and the updated attributes.
 */
export const updateAttributes = (
	updatedValue = {},
	setAttributes,
	blockAttributes = {}
) => {
	const {
		label: originalLabel = '',
		kind: originalKind = '',
		type: originalType = '',
	} = blockAttributes;
	const {
		title: newLabel = '',
		label: newLabelFromLabel = '',
		url: newUrl,
		opensInNewTab,
		id: newID,
		kind: newKind = originalKind,
		type: newType = originalType,
	} = updatedValue;
	const finalNewLabel = newLabel || newLabelFromLabel;
	const newLabelWithoutHttp = finalNewLabel.replace( /http(s?):\/\//gi, '' );
	const newUrlWithoutHttp = newUrl?.replace( /http(s?):\/\//gi, '' ) ?? '';
	const label =
		finalNewLabel &&
		finalNewLabel !== originalLabel &&
		newLabelWithoutHttp !== newUrlWithoutHttp
			? escapeHTML( finalNewLabel )
			: originalLabel || escapeHTML( newUrlWithoutHttp );
	const type = newType === 'post_tag' ? 'tag' : newType.replace( '-', '_' );
	const isBuiltInType =
		[ 'post', 'page', 'tag', 'category' ].indexOf( type ) > -1;
	const kind =
		( ! newKind && ! isBuiltInType ) || newKind === 'custom'
			? 'custom'
			: newKind;
	const attributes = {
		...( newUrl !== undefined
			? { url: newUrl ? encodeURI( safeDecodeURI( newUrl ) ) : newUrl }
			: {} ),
		...( label && { label } ),
		...( undefined !== opensInNewTab && { opensInNewTab } ),
		...( kind && { kind } ),
		...( type && type !== 'URL' && { type } ),
	};

	if ( newUrl && ! newID && blockAttributes.id ) {
		if ( shouldSeverEntityLink( blockAttributes.url, newUrl ) ) {
			attributes.id = undefined;
			attributes.kind = 'custom';
			attributes.type = 'custom';
		}
	} else if ( newID && Number.isInteger( newID ) ) {
		attributes.id = newID;
	} else if ( blockAttributes.id ) {
		attributes.kind = kind;
		attributes.type = type;
	}

	setAttributes( attributes );

	const finalId = 'id' in attributes ? attributes.id : blockAttributes.id;
	const finalKind =
		'kind' in attributes ? attributes.kind : blockAttributes.kind;

	return {
		isEntityLink: !! finalId && finalKind !== 'custom',
		attributes,
	};
};
